import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { RouterModule } from '@angular/router';
import { of } from 'rxjs';
import { QuranVersesComponent } from './quran-verses.component';
import { AuthService } from '../../core/services/api.service';
import { QuranVerse } from '../../core/models/morabbi.models';

const verse = (id: number, surah: string, verseNo: number, textAr: string): QuranVerse =>
  ({ id, surah, verseNo, textAr, textFa: null, topic: null, createdAt: '2026-01-01T00:00:00Z' } as QuranVerse);

describe('QuranVersesComponent', () => {
  let fixture: ComponentFixture<QuranVersesComponent>;
  let component: QuranVersesComponent;
  let authSpy: jest.Mocked<Pick<AuthService, 'getQuranVerses' | 'searchQuranVerses'>>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        RouterModule.forRoot([]),
        QuranVersesComponent
      ],
      providers: [
        {
          provide: AuthService,
          useValue: {
            isAdminManager: jest.fn().mockReturnValue(false),
            getQuranVerses: jest.fn(),
            searchQuranVerses: jest.fn(),
            deleteQuranVerse: jest.fn()
          }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(QuranVersesComponent);
    component = fixture.componentInstance;
    authSpy = TestBed.inject(AuthService) as jest.Mocked<Pick<AuthService, 'getQuranVerses' | 'searchQuranVerses'>>;
  });

  it('should load verses on init', () => {
    authSpy.getQuranVerses.mockReturnValue(of([verse(1, 'الفاتحه', 1, 'بسم الله'), verse(2, 'الفاتحه', 2, 'الرحمن')]) as never);
    component.ngOnInit();
    expect(component.results().length).toBe(2);
  });

  it('should filter by surah', () => {
    authSpy.getQuranVerses.mockReturnValue(of([
      verse(1, 'الفاتحه', 1, 'بسم الله'),
      verse(2, 'البقره', 1, 'الم'),
      verse(3, 'الفاتحه', 2, 'الرحمن')
    ]) as never);
    component.ngOnInit();
    component.surahFilter = 'الفاتحه';
    expect(component.displayed().length).toBe(2);
    expect(component.displayed().every((v) => v.surah === 'الفاتحه')).toBe(true);
  });

  it('should show surah options from results', () => {
    authSpy.getQuranVerses.mockReturnValue(of([
      verse(1, 'الفاتحه', 1, 'x'),
      verse(2, 'البقره', 1, 'y'),
      verse(3, 'الفاتحه', 2, 'z')
    ]) as never);
    component.ngOnInit();
    expect(component.surahs()).toEqual(['البقره', 'الفاتحه']);
  });

  it('should paginate with showMore', () => {
    const verses = Array.from({ length: 250 }, (_, i) => verse(i, 'الفاتحه', i + 1, 't' + i));
    authSpy.getQuranVerses.mockReturnValue(of(verses) as never);
    component.ngOnInit();
    expect(component.shown()).toBe(200);
    component.showMore();
    expect(component.shown()).toBe(400);
  });

  it('should debounce search and call searchQuranVerses', fakeAsync(() => {
    authSpy.getQuranVerses.mockReturnValue(of([]) as never);
    authSpy.searchQuranVerses.mockReturnValue(of({ results: [verse(10, 'البقره', 5, 'match')], count: 1 }) as never);
    component.ngOnInit();
    component.search = 'match';
    component.onSearch();
    tick(300);
    expect(authSpy.searchQuranVerses).toHaveBeenCalledWith('match');
    expect(component.results().length).toBe(1);
  }));
});
