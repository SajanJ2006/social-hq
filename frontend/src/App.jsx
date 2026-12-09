import './App.css'
import Sidebar from './components/Sidebar'
import Header from './components/Header'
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

      <div className = "main-layout">
        <Header />

        <main className = "main-content">

        <h1>Boom</h1>

        <p>Your nightlife operations, at a glance</p>

        </main>

      </div>

      
    </div>
  )
}

export default App