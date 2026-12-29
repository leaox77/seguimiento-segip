import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import App from './App';
import { ToastProvider } from './components/ui';
import NubeGate from './components/NubeGate';

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <NubeGate><ToastProvider><App /></ToastProvider></NubeGate>
  </React.StrictMode>
);

