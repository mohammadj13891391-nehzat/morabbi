import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { AuthService } from '../../core/services/api.service';
import { environment } from '../../../environments/environment';

interface TrainingSample {
  audio: string;
  text: string;
  user: string | null;
  at: string;
}

@Component({
  selector: 'app-stt-training',
  imports: [CommonModule, FormsModule],
  template: `
    <div class="page-header">
      <h1 class="page-title">آموزش مدل گفتار</h1>
    </div>

    <div class="alert alert-error" *ngIf="error()">{{ error() }}</div>
    <div class="alert alert-success" *ngIf="info()">{{ info() }}</div>

    <div class="card">
      <h3 class="card-title">ثبت نمونه صوتی</h3>
      <p class="hint">
        صدا را ضبط کنید یا فایل صوتی انتخاب کنید. سیستم به‌صورت
        خودکار متن را ترنسکرایب می‌کند و شما می‌توانید آن را ویرایش
        کنید.
      </p>

      <div class="toolbar-row">
        <button class="btn btn-record" [class.recording]="recording()" [disabled]="busy()" (click)="toggleRecording()">
          {{ recording() ? 'توقف ضبط' : 'ضبط صدا' }}
        </button>
        <label class="btn btn-file">
          فایل صوتی
          <input type="file" accept=".wav,.mp3,.m4a,.ogg,.flac,.webm" hidden (change)="onFilePicked($event)" />
        </label>
      </div>

      <div class="transcribe-hint" *ngIf="transcribing()">
        <span class="spinner"></span> در حال ترنسکرایب... (ممکن است تا ۱ دقیقه طول
        بکشد)
      </div>

      <label class="field-label" for="stt-text">متن تصحیح‌شده:</label>
      <textarea
        id="stt-text"
        class="field-textarea"
        [(ngModel)]="text"
        rows="6"
        placeholder="پس از انتخاب یا ضبط صدا، به‌صورت خودکار پر می‌شود — لطفاً ویرایش و تصحیح کنید"
        [disabled]="busy()"
      ></textarea>

      <button class="btn btn-primary" [disabled]="busy() || !audioFile()" (click)="save()">
        ثبت نمونه آموزش
      </button>
    </div>

    <div class="card" style="margin-top: 16px">
      <h3 class="card-title">نمونه‌های اخیر ({{ samples().length }})</h3>
      <div class="empty" *ngIf="samples().length === 0">هنوز نمونه‌ای ثبت نشده است.</div>
      <table class="lp-table" *ngIf="samples().length > 0">
        <thead>
          <tr>
            <th>فایل</th>
            <th>ظ…طھظ†</th>
            <th>تاریخ</th>
          </tr>
        </thead>
        <tbody>
          <tr *ngFor="let s of samples()">
            <td dir="ltr">{{ s.audio }}</td>
            <td>{{ s.text | slice: 0 : 80 }}{{ s.text.length > 80 ? 'â€¦' : '' }}</td>
            <td>{{ s.at | date: 'yyyy/MM/dd HH:mm' }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  `,
  styles: `
    .toolbar-row {
      display: flex;
      gap: 12px;
      align-items: center;
      margin: 12px 0;
      flex-wrap: wrap;
    }
    .btn-record {
      position: relative;
    }
    .btn-record.recording {
      background: #dc3545;
      color: #fff;
    }
    .btn-file {
      cursor: pointer;
      display: inline-block;
    }
    .transcribe-hint {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 10px 14px;
      background: #fff3cd;
      border: 1px solid #ffc107;
      border-radius: 8px;
      margin: 12px 0;
      color: #856404;
    }
    .spinner {
      width: 16px;
      height: 16px;
      border: 2px solid #ffc107;
      border-top-color: transparent;
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
    }
    @keyframes spin {
      to {
        transform: rotate(360deg);
      }
    }
    .field-label {
      display: block;
      margin: 12px 0 6px;
      font-weight: 600;
    }
    .field-textarea {
      width: 100%;
      padding: 10px;
      border: 1px solid #ccc;
      border-radius: 8px;
      font-size: 14px;
      resize: vertical;
    }
    .field-textarea:disabled {
      background: var(--lp-surface-2);
    }
    .hint {
      color: var(--lp-muted);
      font-size: 13px;
      margin: 4px 0 12px;
    }
    .btn-primary {
      margin-top: 12px;
    }
  `
})
export class SttTrainingComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly base = environment.apiUrl;

  readonly recording = signal(false);
  readonly transcribing = signal(false);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly info = signal<string | null>(null);
  readonly samples = signal<TrainingSample[]>([]);

  text = '';
  readonly audioFile = signal<File | null>(null);

  private mediaRecorder: MediaRecorder | null = null;
  private audioChunks: Blob[] = [];

  ngOnInit(): void {
    this.loadSamples();
  }

  private loadSamples(): void {
    this.http
      .get(`${this.base}/api/training/samples`, { params: { limit: '10' } })

      .subscribe({
        next: (data) => this.samples.set((data as TrainingSample[]) ?? []),
        error: () => {}
      });
  }

  toggleRecording(): void {
    if (this.recording()) {
      this.mediaRecorder?.stop();
      this.recording.set(false);
      return;
    }

    navigator.mediaDevices
      .getUserMedia({ audio: true })
      .then((stream) => {
        const recorder = new MediaRecorder(stream);
        this.audioChunks = [];
        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) this.audioChunks.push(e.data);
        };
        recorder.onstop = () => {
          stream.getTracks().forEach((t) => t.stop());
          const blob = new Blob(this.audioChunks, { type: 'audio/webm' });
          if (blob.size > 0) {
            const file = new File([blob], `recording-${Date.now()}.webm`, { type: 'audio/webm' });
            this.audioFile.set(file);
            this.transcribe(file);
          }
        };
        this.mediaRecorder = recorder;
        recorder.start();
        this.recording.set(true);
      })
      .catch(() => {
        this.error.set('دسترسی به میکروفون ممکن نشد.');
      });
  }

  onFilePicked(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) {
      this.audioFile.set(file);
      this.transcribe(file);
    }
  }

  private transcribe(file: File): void {
    this.transcribing.set(true);
    this.error.set(null);
    const form = new FormData();
    form.append('file', file);
    form.append('language', 'fa');

    this.http
      .post(`${this.base}/api/training/local-transcribe`, form)

      .subscribe({
        next: (res) => {
          const r = res as { text: string };
          this.text = r.text ?? '';
          this.transcribing.set(false);
        },
        error: (err: HttpErrorResponse) => {
          this.transcribing.set(false);
          const msg = err?.error?.message ?? 'ترنسکرایب ناموفق بود.';
          this.error.set(msg);
        }
      });
  }

  save(): void {
    const file = this.audioFile();
    if (!file || !this.text.trim()) return;
    this.busy.set(true);
    this.error.set(null);
    const form = new FormData();
    form.append('file', file);
    form.append('text', this.text);

    this.http
      .post(`${this.base}/api/training/samples`, form)

      .subscribe({
        next: () => {
          this.busy.set(false);
          this.info.set('نمونه با موفقیت ثبت شد.');
          this.text = '';
          this.audioFile.set(null);
          this.loadSamples();
          setTimeout(() => this.info.set(null), 4000);
        },
        error: (err: HttpErrorResponse) => {
          this.busy.set(false);
          this.error.set(err?.error?.message ?? 'ثبت نمونه ناموفق بود.');
        }
      });
  }
}
