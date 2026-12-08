import React, { useEffect } from 'react'
import { useDispatch } from 'react-redux'
import { AppContent, AppSidebar, AppFooter, AppHeader } from '../components/index'
import api from '../services/api'

const DefaultLayout = () => {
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

export default DefaultLayout
