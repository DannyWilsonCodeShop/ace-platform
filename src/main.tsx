import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import outputs from '../amplify_outputs.json';
import { initAmplify } from './auth/cookieStorage';
import App from './App';
import './index.css';

// Configure Amplify — fix groups format before any module reads it
const amplifyConfig = JSON.parse(JSON.stringify(outputs));
if (amplifyConfig.auth?.groups && Array.isArray(amplifyConfig.auth.groups)) {
  amplifyConfig.auth.groups = amplifyConfig.auth.groups.map((g: any) =>
    typeof g === 'string' ? g : Object.keys(g)[0]
  );
}
// configure first, then swap token storage (configure() resets it to localStorage)
initAmplify(amplifyConfig, window.location.hostname);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30000, retry: 1 },
  },
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>
);
