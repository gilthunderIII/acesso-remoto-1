import { BrowserRouter, Routes, Route, Link } from 'react-router-dom';
import RemoteViewer from './components/RemoteViewer';
import DeviceList from './components/DeviceList';
import AdminPanel from './components/AdminPanel';

function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen bg-[#F8FAFC] text-slate-900 font-sans">
        <Routes>
          <Route path="/" element={<DeviceList />} />
          <Route path="/viewer" element={<RemoteViewer />} />
          <Route path="/devices" element={<DeviceList />} />
          <Route path="/admin" element={<AdminPanel />} />
        </Routes>
      </div>
    </BrowserRouter>
  );
}

export default App;
