import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  CButton,
  CCol,
  CContainer,
  CFormInput,
  CInputGroup,
  CInputGroupText,
  CRow,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilMagnifyingGlass } from '@coreui/icons'

const Page404 = () => {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')

  const routeMap = {
    dashboard: '/dashboard',
    pos: '/pos',
    sale: '/sales',
    inventory: '/inventory',
    category: '/categories',
    payment: '/payments',
    mpesa: '/payments',
    customer: '/customers',
    report: '/reports',
    user: '/users',
    setting: '/settings',
  }

  const handleSearch = (event) => {
    event.preventDefault()
    const key = Object.keys(routeMap).find((word) => query.toLowerCase().includes(word))
    navigate(key ? routeMap[key] : '/dashboard')
  }

  return (
    <div className="bg-body-tertiary min-vh-100 d-flex flex-row align-items-center">
      <CContainer>
        <CRow className="justify-content-center">
          <CCol md={6}>
            <div className="clearfix">
              <h1 className="float-start display-3 me-4">404</h1>
              <h4 className="pt-3">Oops! You{"'"}re lost.</h4>
              <p className="text-body-secondary float-start">
                The page you are looking for was not found.
              </p>
            </div>
            <form onSubmit={handleSearch}>
              <CInputGroup className="input-prepend">
                <CInputGroupText>
                  <CIcon icon={cilMagnifyingGlass} />
                </CInputGroupText>
                <CFormInput
                  type="text"
                  placeholder="What are you looking for?"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
                <CButton type="submit" color="info">
                  Search
                </CButton>
              </CInputGroup>
            </form>
          </CCol>
        </CRow>
      </CContainer>
    </div>
  )
}

export default Page404
