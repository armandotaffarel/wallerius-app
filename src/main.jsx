import React from 'react'
import ReactDOM from 'react-dom/client'
import App from '@/App.jsx'
import '@/index.css'
import { getPageTitle } from '@/lib/pageTitles'

// Aba do navegador em português desde o carregamento, antes mesmo de o login ser conferido.
document.title = getPageTitle(window.location.pathname)

ReactDOM.createRoot(document.getElementById('root')).render(
  <App />
)