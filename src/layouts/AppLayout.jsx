import React, { useEffect } from 'react'
import { useDispatch } from 'react-redux'

import api from '../services/api'
import AppContent from './AppContent'
import AppFooter from './AppFooter'
import AppHeader from './AppHeader'
import AppSidebar from './AppSidebar'

const AppLayout = () => {
  const dispatch = useDispatch()

  useEffect(() => {
    api
      .get('/accounts/profile/')
      .then(({ data }) => {
        localStorage.setItem('smartstock_user', JSON.stringify(data))
        dispatch({ type: 'set', user: data })
      })
      .catch(() => {})

    api
      .get('/accounts/settings/')
      .then(({ data }) => {
        dispatch({ type: 'set', storeSettings: data })
      })
      .catch(() => {})
  }, [dispatch])

  return (
    <div>
      <AppSidebar />
      <div className="wrapper d-flex flex-column min-vh-100">
        <AppHeader />
        <div className="body flex-grow-1">
          <AppContent />
        </div>
        <AppFooter />
      </div>
    </div>
  )
}

export default AppLayout
