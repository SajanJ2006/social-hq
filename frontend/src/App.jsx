import './App.css'
import Sidebar from './components/Sidebar'
/* 
function App() {
  return (
    
    <main className = "welcome-screen"> 

      <Brand />

      <p className = "brand-tagline">
        Nightlife, Under Control.
      </p>

    </main>
  )
}

export default App
*/

function App() {
  return (
    <div className = "app-layout">

      <Sidebar />

      <main className = "main-content">
        <h1>boom</h1>
        <p>Your nightlife operations, at a glance</p>
      </main>
    </div>
  )
}

export default App