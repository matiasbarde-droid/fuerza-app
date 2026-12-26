import { lazy, Suspense, useState } from 'react';
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { DbProblem, ErrorBoundary, useDbStatus } from './DbGate';
import BottomNav from './BottomNav';
import UpdateBanner from './UpdateBanner';
import ExerciseListPage from '../features/exercises/ExerciseListPage';
import ExerciseDetailPage from '../features/exercises/ExerciseDetailPage';
import CustomExerciseForm from '../features/exercises/CustomExerciseForm';
import RoutinesPage from '../features/routines/RoutinesPage';
import PlansPage from '../features/routines/PlansPage';
import PlanDetailPage from '../features/routines/PlanDetailPage';
import QuizPage from '../features/routines/QuizPage';
import RoutineEditorPage from '../features/routines/RoutineEditorPage';
import ExercisePickerPage from '../features/routines/ExercisePickerPage';
import SettingsPage from '../features/settings/SettingsPage';
import TrainPage from '../features/workout/TrainPage';
import SessionPickerPage from '../features/workout/SessionPickerPage';
import SummaryPage from '../features/workout/SummaryPage';
import { RoutineReplacePage, SessionReplacePage } from '../features/workout/ReplacePages';

// Progreso (con la librería de gráficos) se carga solo al abrir esa pestaña.
const HistoryPage = lazy(() => import('../features/progress/HistoryPage'));
const WeeklyPage = lazy(() => import('../features/progress/WeeklyPage'));
const SessionDetailPage = lazy(() => import('../features/progress/SessionDetailPage'));
const ExerciseProgressListPage = lazy(() =>
  import('../features/progress/ExerciseProgressPages').then((m) => ({ default: m.ExerciseProgressListPage })),
);
const ExerciseProgressPage = lazy(() =>
  import('../features/progress/ExerciseProgressPages').then((m) => ({ default: m.ExerciseProgressPage })),
);
const BodyPage = lazy(() => import('../features/progress/BodyPage'));
const CardioPage = lazy(() => import('../features/progress/LogPages').then((m) => ({ default: m.CardioPage })));

export default function App() {
  const dbStatus = useDbStatus();
  const [libraryOnly, setLibraryOnly] = useState(false);
  const navigate = useNavigate();

  // Si el almacenamiento local no funciona, se explica en vez de mostrar pantallas vacías.
  if (dbStatus.state === 'problem' && !libraryOnly) {
    return (
      <>
        <DbProblem
          reason={dbStatus.reason}
          onContinue={() => {
            setLibraryOnly(true);
            navigate('/ejercicios', { replace: true });
          }}
        />
        <UpdateBanner />
      </>
    );
  }

  return (
    <div className="mx-auto flex h-full max-w-xl flex-col">
      {libraryOnly && (
        <button
          onClick={() => setLibraryOnly(false)}
          className="bg-danger/15 px-4 py-2 text-left text-sm text-danger"
        >
          Almacenamiento no disponible: solo funciona la biblioteca. Toca para ver cómo solucionarlo.
        </button>
      )}
      <main className="flex-1 overflow-y-auto pb-24">
        <ErrorBoundary>
        <Suspense fallback={<p className="p-4 text-muted">Cargando…</p>}>
          <Routes>
            <Route path="/" element={<Navigate to="/entrenar" replace />} />
            <Route path="/entrenar" element={<TrainPage />} />
            <Route path="/entrenar/agregar" element={<SessionPickerPage />} />
            <Route path="/entrenar/reemplazar/:exId" element={<SessionReplacePage />} />
            <Route path="/entrenar/resumen/:id" element={<SummaryPage />} />

            <Route path="/rutinas" element={<RoutinesPage />} />
            <Route path="/rutinas/planes" element={<PlansPage />} />
            <Route path="/rutinas/planes/:planId" element={<PlanDetailPage />} />
            <Route path="/rutinas/cuestionario" element={<QuizPage />} />
            <Route path="/rutinas/:id" element={<RoutineEditorPage />} />
            <Route path="/rutinas/:id/dia/:dayId/agregar" element={<ExercisePickerPage />} />
            <Route path="/rutinas/:id/dia/:dayId/reemplazar/:itemId" element={<RoutineReplacePage />} />

            <Route path="/ejercicios" element={<ExerciseListPage />} />
            <Route path="/ejercicios/nuevo" element={<CustomExerciseForm />} />
            <Route path="/ejercicios/:id/editar" element={<CustomExerciseForm />} />
            <Route path="/ejercicios/:id" element={<ExerciseDetailPage />} />

            <Route path="/progreso" element={<WeeklyPage />} />
            <Route path="/progreso/historial" element={<HistoryPage />} />
            <Route path="/progreso/sesion/:id" element={<SessionDetailPage />} />
            <Route path="/progreso/ejercicios" element={<ExerciseProgressListPage />} />
            <Route path="/progreso/ejercicios/:id" element={<ExerciseProgressPage />} />
            <Route path="/progreso/cuerpo" element={<BodyPage />} />
            <Route path="/progreso/peso" element={<Navigate to="/progreso/cuerpo" replace />} />
            <Route path="/progreso/cardio" element={<CardioPage />} />

            <Route path="/ajustes" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/entrenar" replace />} />
          </Routes>
        </Suspense>
        </ErrorBoundary>
      </main>
      <BottomNav />
      <UpdateBanner />
    </div>
  );
}
