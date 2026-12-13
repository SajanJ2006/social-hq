import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'

import AuthProvider from './context/AuthProvider.jsx'
import DataProvider from './context/DataProvicer.jsx'

import './index.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>

    <BrowserRouter>

      <AuthProvider>
        
        <DataProvider>
        
          <App />
        
        </DataProvider>

      </AuthProvider>

    </BrowserRouter>

  </StrictMode>,
)
