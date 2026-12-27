import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { LoginComponent } from './login.component';
import { AuthService } from '../../core/services/api.service';

describe('LoginComponent', () => {
  let fixture: ComponentFixture<LoginComponent>;
  let component: LoginComponent;
  let authSpy: jest.Mocked<Pick<AuthService, 'login'>>;
  let routerSpy: jest.Mocked<Pick<Router, 'navigate'>>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [
        {
          provide: AuthService,
          useValue: { login: jest.fn() }
        },
        {
          provide: Router,
          useValue: { navigate: jest.fn() }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(LoginComponent);
    component = fixture.componentInstance;
    authSpy = TestBed.inject(AuthService) as jest.Mocked<Pick<AuthService, 'login'>>;
    routerSpy = TestBed.inject(Router) as jest.Mocked<Pick<Router, 'navigate'>>;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should navigate to /dashboard on successful login', () => {
    authSpy.login.mockReturnValue(
      of({ token: 'tok', user: { id: 1, phone: '09120000001', name: 'admin', role: 'admin' } })
    );
    component.phone = '09120000001';
    component.password = 'password123';
    component.submit();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/dashboard']);
  });

  it('should set error on failed login', () => {
    authSpy.login.mockReturnValue(throwError(() => ({ status: 401, error: { message: 'ورود ناموفق بود.' } })));
    component.phone = '09120000001';
    component.password = 'wrong';
    component.submit();
    expect(component.error()).toBe('ورود ناموفق بود.');
    expect(component.busy()).toBe(false);
  });

  it('should normalize Persian digits before login', () => {
    authSpy.login.mockReturnValue(of({ token: 't', user: {} as never }));
    component.phone = '۰۹۱۲۰۰۰۰۰۰۱';
    component.password = ' password123 ';
    component.submit();
    expect(authSpy.login).toHaveBeenCalledWith('09120000001', 'password123');
  });

  it('should show distinct message when server is unreachable', () => {
    authSpy.login.mockReturnValue(throwError(() => ({ status: 0, statusText: 'Unknown Error' })));
    component.phone = '09120000001';
    component.password = 'x';
    component.submit();
    expect(component.error()).toContain('ارتباط با سرور برقرار نشد');
  });

  it('should show backend message for pending account (403)', () => {
    authSpy.login.mockReturnValue(
      throwError(() => ({ status: 403, error: { message: 'حساب شما هنوز در انتظار تأیید مدیر است' } }))
    );
    component.phone = '09120000001';
    component.password = 'x';
    component.submit();
    expect(component.error()).toContain('در انتظار تأیید');
  });

  it('should switch to register mode on link click', () => {
    expect(component.mode()).toBe('login');
    component.mode.set('register');
    expect(component.mode()).toBe('register');
  });
});
