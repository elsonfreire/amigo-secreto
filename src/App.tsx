import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { OrganizerPage } from './components/OrganizerPage';
import { ParticipantPage } from './components/ParticipantPage';

export function App() {
  return (
    <BrowserRouter>
      <main className="min-h-screen">
        <Routes>
          <Route path="/" element={<OrganizerPage />} />
          <Route path="/sorteio/:code" element={<ParticipantPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </BrowserRouter>
  );
}

export default App;
