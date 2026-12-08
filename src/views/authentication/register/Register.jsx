import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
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
import api, { getApiError } from '../../../services/api'

const Register = () => {
  const navigate = useNavigate()
  const [form, setForm] = useState({
    username: '',
    email: '',
    password: '',
    first_name: '',
    last_name: '',
  })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const update = (event) => {
    setForm({ ...form, [event.target.name]: event.target.value })
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setLoading(true)

    try {
      await api.post('/accounts/register/', form)
      navigate('/authentication/login')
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
          <CCol md={8} lg={5}>
            <CCard className="p-4">
              <CCardBody>
                <h2 className="h4 text-center mb-4">Create SmartStock account</h2>
                {error && <CAlert color="danger">{error}</CAlert>}
                <CForm onSubmit={handleSubmit} className="row gy-3">
                  <CCol xs={12}>
                    <CFormLabel htmlFor="username">Username</CFormLabel>
                    <CFormInput id="username" name="username" value={form.username} onChange={update} required />
                  </CCol>
                  <CCol xs={6}>
                    <CFormLabel htmlFor="first_name">First name</CFormLabel>
                    <CFormInput id="first_name" name="first_name" value={form.first_name} onChange={update} />
                  </CCol>
                  <CCol xs={6}>
                    <CFormLabel htmlFor="last_name">Last name</CFormLabel>
                    <CFormInput id="last_name" name="last_name" value={form.last_name} onChange={update} />
                  </CCol>
                  <CCol xs={12}>
                    <CFormLabel htmlFor="email">Email</CFormLabel>
                    <CFormInput id="email" name="email" type="email" value={form.email} onChange={update} required />
                  </CCol>
                  <CCol xs={12}>
                    <CFormLabel htmlFor="password">Password</CFormLabel>
                    <CFormInput id="password" name="password" type="password" value={form.password} onChange={update} required />
                  </CCol>
                  <CCol xs={12}>
                    <CButton color="primary" type="submit" className="w-100" disabled={loading}>
                      {loading ? 'Creating account...' : 'Create account'}
                    </CButton>
                  </CCol>
                </CForm>
                <div className="text-center mt-3">
                  Already have an account? <Link to="/authentication/login">Sign in</Link>
                </div>
              </CCardBody>
            </CCard>
          </CCol>
        </CRow>
      </CContainer>
    </div>
  )
}

export default Register
