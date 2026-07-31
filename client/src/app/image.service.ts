import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../environments/environment';

export interface RemoveBackgroundResponse {
  message: string;
  filename?: string;
  url?: string;
}

@Injectable({
  providedIn: 'root'
})
export class ImageService {
  private readonly removeBackgroundUrl = `${environment.apiUrl}/remove-background`;

  constructor(private http: HttpClient) {}

  removeBackground(image: File): Observable<RemoveBackgroundResponse> {
    const formData = new FormData();
    formData.append('image', image);

    return this.http.post<RemoveBackgroundResponse>(this.removeBackgroundUrl, formData);
  }
}
