import './App.css'
import Layout from './components/Layout'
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

*/

function App() {
  return ( 
    <Layout>

      <h1>Boom</h1>

      <p> Your nightlife operations at a glance.</p>

    </Layout>
  )
}

export default App
