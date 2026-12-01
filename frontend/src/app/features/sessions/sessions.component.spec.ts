import { TestBed } from '@angular/core/testing';
import { Router, RouterModule } from '@angular/router';
import { of, throwError } from 'rxjs';
import { SessionsComponent } from './sessions.component';
import { AuthService } from '../../core/services/api.service';
import { MorabbiSession } from '../../core/models/morabbi.models';

const session = (id: number, title: string): MorabbiSession =>
  ({ id, title, date: '2026-01-01', place: null, attendees: null, agenda: null, instructor: null } as MorabbiSession);

describe('SessionsComponent', () => {
  let component: SessionsComponent;
  let authSpy: jest.Mocked<Pick<AuthService, 'getSessions' | 'deleteSession'>>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        RouterModule.forRoot([]),
        SessionsComponent
      ],
      providers: [
        {
          provide: AuthService,
          useValue: {
            getSessions: jest.fn(),
            deleteSession: jest.fn()
          }
        }
      ]
    }).compileComponents();

    component = TestBed.createComponent(SessionsComponent).componentInstance;
    authSpy = TestBed.inject(AuthService) as jest.Mocked<Pick<AuthService, 'getSessions' | 'deleteSession'>>;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should load sessions on init', () => {
    authSpy.getSessions.mockReturnValue(of([session(1, 'جلسه ۱'), session(2, 'جلسه ۲')]) as never);
    component.ngOnInit();
    expect(component.sessions().length).toBe(2);
  });

  it('should show empty state when no sessions', () => {
    authSpy.getSessions.mockReturnValue(of([]) as never);
    component.ngOnInit();
    expect(component.sessions().length).toBe(0);
  });

  it('should delete session and reload on confirm', () => {
    authSpy.getSessions.mockReturnValue(of([session(1, 'جلسه ۱')]) as never);
    component.ngOnInit();
    window.confirm = jest.fn().mockReturnValue(true) as never;
    authSpy.deleteSession.mockReturnValue(of(null) as never);
    component.remove(session(1, 'جلسه ۱'));
    expect(authSpy.deleteSession).toHaveBeenCalledWith(1);
    expect(component.info()).toBe('جلسه حذف شد.');
  });

  it('should not delete when user cancels confirm', () => {
    window.confirm = jest.fn().mockReturnValue(false) as never;
    authSpy.deleteSession.mockReturnValue(of(null) as never);
    component.remove(session(1, 'جلسه ۱'));
    expect(authSpy.deleteSession).not.toHaveBeenCalled();
  });

  it('should set error when getSessions fails', () => {
    authSpy.getSessions.mockReturnValue(throwError(() => ({ error: { message: 'خطای شبکه' } })) as never);
    component.ngOnInit();
    expect(component.error()).toBe('خطای شبکه');
  });
});
