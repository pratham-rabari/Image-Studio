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
  protected processingLabel = signal<string | null>(null);
  protected generatedDescription = signal<string | null>(null);
  protected isDescriptionCopied = signal(false);
  protected compressedSizeLabel = signal<string | null>(null);
  protected originalSizeLabel = signal<string | null>(null);
  protected hasProcessedImage = signal(false);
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
    this.compressedSizeLabel.set(null);
    this.originalSizeLabel.set(this.formatFileSize(file.size));
    this.hasProcessedImage.set(false);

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

  private formatFileSize(bytes?: number): string | null {
    if (bytes === undefined || bytes < 0) {
      return null;
    }

    if (bytes < 1024) {
      return `${bytes} B`;
    }

    if (bytes < 1024 * 1024) {
      return `${(bytes / 1024).toFixed(1)} KB`;
    }

    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  protected async downloadProcessedImage(): Promise<void> {
    const url = this.previewUrl();
    if (!url) {
      return;
    }

    const filename = this.processedFilename() ?? this.getFilenameFromUrl(url);

    try {
      const response = await fetch(url, { credentials: 'same-origin' });
      if (!response.ok) {
        throw new Error('Failed to download processed image.');
      }

      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = filename;
      anchor.rel = 'noopener';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(objectUrl);
      this.statusMessage.set('Download started.');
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
    this.processingLabel.set('Removing Background...');
    this.statusMessage.set(null);

    this.imageService.removeBackground(file).subscribe({
      next: (response: { url?: string; filename?: string }) => {
        const previewUrl = this.buildPreviewUrl(response.url, response.filename);
        this.previewUrl.set(previewUrl);
        this.processedFilename.set(response.filename ?? (previewUrl ? this.getFilenameFromUrl(previewUrl) : null));
        this.selectedFile.set(null);
        this.selectedName.set('Processed image ready for download');
        this.compressedSizeLabel.set(null);
        this.hasProcessedImage.set(true);
        this.statusMessage.set('Background removed successfully. Download it or reset to upload a new image.');
        this.isProcessing.set(false);
        this.processingLabel.set(null);
      },
      error: (err: any) => {
        const message = err?.error?.error || err?.message || 'Failed to remove background.';
        this.statusMessage.set(message);
        this.previewUrl.set(this.originalPreviewUrl);
        this.processedFilename.set(null);
        this.hasProcessedImage.set(false);
        this.isProcessing.set(false);
        this.processingLabel.set(null);
      }
    });
  }

  protected async convertToJpg(): Promise<void> {
    const file = this.selectedFile();
    if (!file) {
      this.statusMessage.set('Please re-upload an image before converting it to JPG.');
      return;
    }

    this.isProcessing.set(true);
    this.processingLabel.set('Converting to JPG...');
    this.statusMessage.set(null);

    this.imageService.convertToJpg(file).subscribe({
      next: (response: { url?: string; filename?: string }) => {
        const previewUrl = this.buildPreviewUrl(response.url, response.filename);
        this.previewUrl.set(previewUrl);
        this.processedFilename.set(response.filename ?? (previewUrl ? this.getFilenameFromUrl(previewUrl) : null));
        this.selectedFile.set(null);
        this.selectedName.set('Processed image ready for download');
        this.compressedSizeLabel.set(null);
        this.hasProcessedImage.set(true);
        this.statusMessage.set('Image converted to JPG successfully. Download it or reset to upload a new image.');
        this.isProcessing.set(false);
        this.processingLabel.set(null);
      },
      error: (err: any) => {
        const message = err?.error?.error || err?.message || 'Failed to convert image to JPG.';
        this.statusMessage.set(message);
        this.previewUrl.set(this.originalPreviewUrl);
        this.processedFilename.set(null);
        this.hasProcessedImage.set(false);
        this.isProcessing.set(false);
        this.processingLabel.set(null);
      }
    });
  }

  protected compressImage(): void {
    const file = this.selectedFile();
    if (!file) {
      this.statusMessage.set('Please select an image before compressing it.');
      return;
    }

    this.isProcessing.set(true);
    this.processingLabel.set('Compressing Image...');
    this.statusMessage.set(null);

    this.imageService.compressImage(file).subscribe({
      next: (response) => {
        const previewUrl = this.buildPreviewUrl(response.url, response.filename);
        this.previewUrl.set(previewUrl);
        this.processedFilename.set(response.filename ?? (previewUrl ? this.getFilenameFromUrl(previewUrl) : null));
        this.compressedSizeLabel.set(this.formatFileSize(response.compressedSize));
        this.selectedFile.set(null);
        this.selectedName.set('Processed image ready for download');
        this.hasProcessedImage.set(true);
        this.statusMessage.set('Image compressed successfully. Download it or reset to upload a new image.');
        this.isProcessing.set(false);
        this.processingLabel.set(null);
      },
      error: (err: any) => {
        const message = err?.error?.error || err?.message || 'Failed to compress image.';
        this.statusMessage.set(message);
        this.previewUrl.set(this.originalPreviewUrl);
        this.processedFilename.set(null);
        this.compressedSizeLabel.set(null);
        this.hasProcessedImage.set(false);
        this.isProcessing.set(false);
        this.processingLabel.set(null);
      }
    });
  }

  protected generateDescription(): void {
    const file = this.selectedFile();
    if (!file) {
      this.statusMessage.set('Please select an image before generating a description.');
      return;
    }

    this.isProcessing.set(true);
    this.processingLabel.set('Generating Description...');
    this.statusMessage.set(null);
    this.generatedDescription.set(null);
    this.isDescriptionCopied.set(false);

    this.imageService.generateImageDescription(file).subscribe({
      next: (response: { description?: string }) => {
        const description = response.description?.trim();
        this.generatedDescription.set(description || null);
        this.statusMessage.set(description ? 'Description generated successfully.' : 'No description was returned.');
        this.isProcessing.set(false);
        this.processingLabel.set(null);
      },
      error: (err: any) => {
        const message = err?.error?.error || err?.message || 'Failed to generate image description.';
        this.generatedDescription.set(null);
        this.statusMessage.set(message);
        this.isProcessing.set(false);
        this.processingLabel.set(null);
      }
    });
  }

  protected async copyGeneratedDescription(): Promise<void> {
    const description = this.generatedDescription();
    if (!description) {
      this.statusMessage.set('Generate a description first before copying it.');
      return;
    }

    try {
      await navigator.clipboard.writeText(description);
      this.isDescriptionCopied.set(true);
      this.statusMessage.set('Description copied to clipboard.');
    } catch {
      this.statusMessage.set('Unable to copy the description. Please try again.');
    }
  }

  protected clearSelection(): void {
    this.selectedName.set('No image selected');
    this.selectedFile.set(null);
    this.previewUrl.set(null);
    this.processedFilename.set(null);
    this.statusMessage.set(null);
    this.isProcessing.set(false);
    this.processingLabel.set(null);
    this.generatedDescription.set(null);
    this.isDescriptionCopied.set(false);
    this.compressedSizeLabel.set(null);
    this.originalSizeLabel.set(null);
    this.hasProcessedImage.set(false);
    this.originalPreviewUrl = null;

    const input = document.getElementById('imageInput') as HTMLInputElement | null;

    if (input) {
      input.value = '';
    }
  }
}
