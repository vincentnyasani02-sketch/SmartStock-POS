import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useDispatch } from 'react-redux'
import {
  CAlert,
  CButton,
  CCard,
  CCardBody,
  CCol,
  CContainer,
  CForm,
  CFormInput,
  CFormLabel,
  CRow,
} from '@coreui/react'
import api, { getApiError } from '../../services/api'
import { login } from '../../services/auth'

const Login = () => {
  const navigate = useNavigate()
  const dispatch = useDispatch()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleLogin = async (event) => {
    event.preventDefault()
    setError('')
    setLoading(true)

    try {
      const { data } = await login(username, password)
      localStorage.setItem('smartstock_access', data.access)
      localStorage.setItem('smartstock_refresh', data.refresh)
      const profileRes = await api.get('/accounts/profile/')
      localStorage.setItem('smartstock_user', JSON.stringify(profileRes.data))
      dispatch({ type: 'set', user: profileRes.data })
      navigate('/dashboard')
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="bg-body-tertiary min-vh-100 d-flex flex-row align-items-center">
      <CContainer>
        <CRow className="justify-content-center">
          <CCol md={8} lg={6} xl={5}>
            <div className="d-flex flex-column gap-4">
              <div className="text-center">
                <h1 className="h2 fw-bold mb-1">SmartStock POS</h1>
                <p className="text-body-secondary mb-0">Smart Business. Smarter Inventory.</p>
              </div>
              <CCard className="p-4 shadow-sm">
                <CCardBody className="d-flex flex-column gap-4">
                  <h2 className="h5 text-center mb-0">Sign in to your account</h2>
                  {error && <CAlert color="danger">{error}</CAlert>}
                  <CForm onSubmit={handleLogin} className="row gy-3">
                    <CCol xs={12}>
                      <CFormLabel htmlFor="username">Username</CFormLabel>
                      <CFormInput
                        id="username"
                        value={username}
                        onChange={(event) => setUsername(event.target.value)}
                        placeholder="Enter username"
                        autoComplete="username"
                        required
                      />
                    </CCol>
                    <CCol xs={12}>
                      <CFormLabel htmlFor="password">Password</CFormLabel>
                      <CFormInput
                        id="password"
                        type="password"
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        placeholder="Enter password"
                        autoComplete="current-password"
                        required
                      />
                    </CCol>
                    <CCol xs={12} className="pt-2">
                      <CButton color="primary" type="submit" className="w-100" disabled={loading}>
                        {loading ? 'Signing in...' : 'Sign in'}
                      </CButton>
                    </CCol>
                  </CForm>
                  <div className="text-center">
                    <Link to="/authentication/reset-password">Forgot password?</Link>
                  </div>
                  <div className="text-center">
                    <small className="text-body-secondary">
                      Don't have an account?{' '}
                      <Link to="/register" className="text-decoration-none">
                        Sign up
                      </Link>
                    </small>
                  </div>
                </CCardBody>
              </CCard>
            </div>
          </CCol>
        </CRow>
      </CContainer>
    </div>
  )
}

export default Login
