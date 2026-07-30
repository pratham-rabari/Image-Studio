import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface RemoveBackgroundResponse {
  message: string;
  filename?: string;
  url?: string;
}

@Injectable({
  providedIn: 'root'
})
export class ImageService {
  private readonly apiUrl = 'http://localhost:4000/api/remove-background';

  constructor(private http: HttpClient) {}

  removeBackground(image: File): Observable<RemoveBackgroundResponse> {
    const formData = new FormData();
    formData.append('image', image);

    return this.http.post<RemoveBackgroundResponse>(this.apiUrl, formData);
  }
}
