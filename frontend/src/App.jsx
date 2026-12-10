import './App.css'
import { Routes, Route } from 'react-router-dom'

import Layout from './components/Layout'
import Dashboard from './pages/Dashboard'
import Events from './pages/Events'
import Guestlists from './pages/Guestlists'
import Guests from './pages/Guests'
import Promoters from './pages/Promoters'
import Venues from './pages/Venues'
import Staff from './pages/Staff'

import Login from './pages/Login' 
import ProtectedRoute from './components/ProtectedRoute'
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



function App() {
  return ( 
    <Layout>

      <h1>Boom</h1>

      <p> Your nightlife operations at a glance.</p>

    </Layout>
  )
}

export default App

*/

function App () {
  return (
    <Routes>

      <Route path = "/login" element = {<Login />} />

      <Route element = {<ProtectedRoute/>}>
      
        <Route path = "/" element = {<Layout />}>

          <Route index element = {<Dashboard />} />
          <Route path = "events" element = {<Events />} />
          <Route path = "guestlists" element = {<Guestlists />} />
          <Route path = "guests" element = {<Guests />} />
          <Route path = "promoters" element = {<Promoters />} />
          <Route path = "venues" element = {<Venues />} />
          <Route path = "staff" element = {<Staff />} />


        </Route>

      </Route>

    </Routes>
  )
}

export default App