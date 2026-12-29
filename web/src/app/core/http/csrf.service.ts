import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../api/api.service';

/** Promise wrapper over `ApiService.ensureCsrf()`: one `GET /sanctum/csrf-cookie` per page load, reset after a 419. */
@Injectable({ providedIn: 'root' })
export class CsrfService {
  private readonly api = inject(ApiService);

  ensure(): Promise<void> {
    return firstValueFrom(this.api.ensureCsrf());
  }
}
