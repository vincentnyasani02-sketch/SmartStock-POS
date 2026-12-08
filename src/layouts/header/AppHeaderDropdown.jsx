import React from 'react'
import { useNavigate } from 'react-router-dom'
import { useSelector } from 'react-redux'
import {
  CAvatar,
  CBadge,
  CDropdown,
  CDropdownDivider,
  CDropdownHeader,
  CDropdownItem,
  CDropdownMenu,
  CDropdownToggle,
} from '@coreui/react'
import { cilAccountLogout, cilSettings, cilUser } from '@coreui/icons'
import CIcon from '@coreui/icons-react'

import { logoutUser } from '../../services/api'

const AppHeaderDropdown = () => {
  const navigate = useNavigate()
  const user = useSelector((state) => state.user)
  const isAdmin = user?.role === 'ADMIN' || user?.is_staff
  const initials = (user?.username || 'SS').slice(0, 2).toUpperCase()

  return (
    <CDropdown variant="nav-item">
      <CDropdownToggle placement="bottom-end" className="py-0 pe-0 d-flex align-items-center gap-2" caret={false}>
        <CAvatar color="primary" textColor="white" size="md">
          {initials}
        </CAvatar>
      </CDropdownToggle>
      <CDropdownMenu className="pt-0" placement="bottom-end">
        <CDropdownHeader className="bg-body-secondary fw-semibold mb-2">
          <div>{user?.username || 'SmartStock User'}</div>
          <CBadge color={isAdmin ? 'info' : 'secondary'} className="mt-1">
            {user?.role || 'CASHIER'}
          </CBadge>
        </CDropdownHeader>
        <CDropdownItem onClick={() => navigate('/dashboard')} style={{ cursor: 'pointer' }}>
          <CIcon icon={cilUser} className="me-2" />
          Dashboard
        </CDropdownItem>
        {isAdmin && (
          <CDropdownItem onClick={() => navigate('/settings')} style={{ cursor: 'pointer' }}>
            <CIcon icon={cilSettings} className="me-2" />
            Settings
          </CDropdownItem>
        )}
        <CDropdownDivider />
        <CDropdownItem onClick={logoutUser} style={{ cursor: 'pointer' }} className="text-danger">
          <CIcon icon={cilAccountLogout} className="me-2" />
          Logout
        </CDropdownItem>
      </CDropdownMenu>
    </CDropdown>
  )
}

export default AppHeaderDropdown
