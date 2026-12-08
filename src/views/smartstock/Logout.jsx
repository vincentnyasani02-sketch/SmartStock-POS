import { useEffect } from 'react'
import { CSpinner } from '@coreui/react'
import { logoutUser } from '../../services/api'

const Logout = () => {
  useEffect(() => {
    logoutUser()
  }, [])

  return (
    <div className="d-flex justify-content-center align-items-center py-5 gap-2">
      <CSpinner color="primary" size="sm" />
      <span>Signing out of SmartStock POS...</span>
    </div>
  )
}

export default Logout
