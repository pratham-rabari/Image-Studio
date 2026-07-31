import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ImageService } from '../image.service';
import { environment } from '../../environments/environment';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './home.html',
  styleUrl: './home.css'
})
export class HomeComponent {
  private readonly imageService = inject(ImageService);

  protected readonly appName = signal('Image-Studio');
  protected readonly subtitle = signal('Upload an image and preview it instantly.');
  protected selectedName = signal('No image selected');
  protected selectedFile = signal<File | null>(null);
  protected previewUrl = signal<string | null>(null);
  protected processedFilename = signal<string | null>(null);
  protected statusMessage = signal<string | null>(null);
  protected isProcessing = signal(false);
  private originalPreviewUrl: string | null = null;

  protected onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];

    if (!file) {
      return;
    }

    const allowedTypes = /\.(jpe?g|png|webp)$/i;
    const isImageMime = file.type.startsWith('image/');
    const isImageExtension = allowedTypes.test(file.name);

    if (!isImageMime || !isImageExtension) {
      this.selectedFile.set(null);
      this.previewUrl.set(null);
      this.selectedName.set('Invalid file type. Please select an image.');
      input.value = '';
      return;
    }

    this.selectedFile.set(file);
    this.selectedName.set(file.name);
    this.processedFilename.set(null);

    const reader = new FileReader();
    reader.onload = () => {
      const preview = reader.result as string;
      this.originalPreviewUrl = preview;
      this.previewUrl.set(preview);
    };
    reader.readAsDataURL(file);
  }

  private buildPreviewUrl(url?: string, filename?: string): string | null {
    const raw = url || filename;
    if (!raw) {
      return null;
    }

    const trimmed = raw.trim();
    if (!trimmed) {
      return null;
    }

    if (/^https?:\/\//i.test(trimmed)) {
      return trimmed;
    }

    const backendOrigin = new URL(environment.apiUrl).origin;
    const normalizedPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;

    if (trimmed.startsWith('uploads/')) {
      return `${backendOrigin}/${trimmed}`;
    }

    return `${backendOrigin}${normalizedPath}`;
  }

  private getFilenameFromUrl(url: string): string {
    try {
      const parsed = new URL(url, window.location.origin);
      const segments = parsed.pathname.split('/').filter(Boolean);
      const rawName = segments.pop() ?? 'processed-image.png';
      return rawName || 'processed-image.png';
    } catch {
      return 'processed-image.png';
    }
  }

  protected async downloadProcessedImage(): Promise<void> {
    const url = this.previewUrl();
    if (!url) {
      return;
    }

    const filename = this.processedFilename() ?? this.getFilenameFromUrl(url);

    try {
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error('Failed to download processed image.');
      }

      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(objectUrl);
    } catch (error) {
      this.statusMessage.set('Unable to download the processed image. Please try again.');
    }
  }

  protected async removeBackground(): Promise<void> {
    const file = this.selectedFile();
    if (!file) {
      this.statusMessage.set('Please select an image before removing the background.');
      return;
    }

    this.isProcessing.set(true);
    this.statusMessage.set(null);

    this.imageService.removeBackground(file).subscribe({
      next: (response: { url?: string; filename?: string }) => {
        const previewUrl = this.buildPreviewUrl(response.url, response.filename);
        this.previewUrl.set(previewUrl);
        this.processedFilename.set(response.filename ?? (previewUrl ? this.getFilenameFromUrl(previewUrl) : null));
        this.statusMessage.set('Background removed successfully.');
        this.isProcessing.set(false);
      },
      error: (err: any) => {
        const message = err?.error?.error || err?.message || 'Failed to remove background.';
        this.statusMessage.set(message);
        this.previewUrl.set(this.originalPreviewUrl);
        this.processedFilename.set(null);
        this.isProcessing.set(false);
      }
    });
  }

  protected clearSelection(): void {
    this.selectedName.set('No image selected');
    this.selectedFile.set(null);
    this.previewUrl.set(null);
    this.processedFilename.set(null);
    this.statusMessage.set(null);
    this.isProcessing.set(false);
    this.originalPreviewUrl = null;

    const input = document.getElementById('imageInput') as HTMLInputElement | null;

    if (input) {
      input.value = '';
    }
  }
}
