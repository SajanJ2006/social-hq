import './App.css'
import { Routes, Route, Navigate } from 'react-router-dom'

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

import RoleRoute from './components/RoleRoute'
import Unauthorized from './pages/Unauthorized'
import CheckIn from './pages/CheckIn'
import { PERMISSIONS, ROLES } from './config/permissions'
import { useAuth } from './context/AuthContext'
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

  const { user } = useAuth()
  return (
    <Routes>

      <Route path = "/login" element = {<Login />} />

      <Route element = {<ProtectedRoute/>}>

        <Route path = "/" element = {<Layout />}>

          <Route element = {user?.role === ROLES.DOOR_STAFF ? <Navigate to = "/check-in" replace /> : <RoleRoute allowedRoles = {PERMISSIONS.OVERVIEW} />
          
          }>
            <Route index element = {<Dashboard />} />

          </Route>

          <Route element = {

            <RoleRoute allowedRoles = {PERMISSIONS.EVENTS} />
          }> 

            <Route path = "events" element = {<Events />} />
            
          </Route>

          <Route element = {

            <RoleRoute allowedRoles = {PERMISSIONS.GUESTLISTS} />
          
          }> 

            <Route path = "guestlists" element = {<Guestlists />} />

          </Route>


          <Route element = {

            <RoleRoute allowedRoles = {PERMISSIONS.GUESTS} />
          
          }> 

            <Route path = "guests" element = {<Guests />} />

          </Route>


          <Route element = {

            <RoleRoute allowedRoles = {PERMISSIONS.PROMOTERS} />

          }> 

            <Route path = "promoters" element = {<Promoters />} />


          </Route>

          <Route element = {

            <RoleRoute allowedRoles = {PERMISSIONS.VENUES} />

          }> 

            <Route path = "venues" element = {<Venues />} />

          </Route>


          <Route element = {

            <RoleRoute allowedRoles = {PERMISSIONS.STAFF} />

          }> 

            <Route path = "staff" element = {<Staff />} />

          </Route>


          <Route element = {

            <RoleRoute allowedRoles = {PERMISSIONS.CHECK_IN} />

          }> 

            <Route path = "check-in" element = {<CheckIn />} />

          </Route>

          <Route path = "unauthorized" element = {<Unauthorized />} />

        </Route>

      </Route>

    </Routes>
  )
}

export default App