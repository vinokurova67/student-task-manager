import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import DemoNotice from './components/DemoNotice';
import './styles.css';

createRoot(document.getElementById('root')).render(
  <>
    {import.meta.env.VITE_DEMO === 'true' && <DemoNotice />}
    <App />
  </>,
);
