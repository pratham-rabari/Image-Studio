import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../environments/environment';

export interface RemoveBackgroundResponse {
  message: string;
  filename?: string;
  url?: string;
}

export interface ConvertToJpgResponse {
  message: string;
  filename?: string;
  url?: string;
}

export interface CompressImageResponse {
  success: boolean;
  message: string;
  filename?: string;
  url?: string;
  originalSize?: number;
  compressedSize?: number;
  compressionPercentage?: number;
}

export interface GenerateImageDescriptionResponse {
  description?: string;
}

@Injectable({
  providedIn: 'root'
})
export class ImageService {
  private readonly removeBackgroundUrl = `${environment.apiUrl}/remove-background`;
  private readonly convertToJpgUrl = `${environment.apiUrl}/convert-to-jpg`;
  private readonly compressImageUrl = `${environment.apiUrl}/compress-image`;
  private readonly generateImageDescriptionUrl = `${environment.apiUrl}/generate-description`;

  constructor(private http: HttpClient) {}

  removeBackground(image: File): Observable<RemoveBackgroundResponse> {
    const formData = new FormData();
    formData.append('image', image);

    return this.http.post<RemoveBackgroundResponse>(this.removeBackgroundUrl, formData);
  }

  convertToJpg(image: File): Observable<ConvertToJpgResponse> {
    const formData = new FormData();
    formData.append('image', image);

    return this.http.post<ConvertToJpgResponse>(this.convertToJpgUrl, formData);
  }

  compressImage(image: File): Observable<CompressImageResponse> {
    const formData = new FormData();
    formData.append('image', image);

    return this.http.post<CompressImageResponse>(this.compressImageUrl, formData);
  }

  generateImageDescription(image: File): Observable<GenerateImageDescriptionResponse> {
    const formData = new FormData();
    formData.append('image', image);

    return this.http.post<GenerateImageDescriptionResponse>(this.generateImageDescriptionUrl, formData);
  }
}
