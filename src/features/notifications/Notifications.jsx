import { useCallback, useEffect, useState } from 'react'
import { useSelector } from 'react-redux'
import {
  CAlert,
  CBadge,
  CButton,
  CCard,
  CCardBody,
  CCardHeader,
  CCol,
  CForm,
  CFormInput,
  CFormLabel,
  CRow,
  CSpinner,
  CTable,
  CTableBody,
  CTableDataCell,
  CTableHead,
  CTableHeaderCell,
  CTableRow,
} from '@coreui/react'
import api, { getApiError } from '../../services/api'

const Notifications = () => {
  const user = useSelector((state) => state.user)
  const isAdmin = user?.role === 'ADMIN' || user?.is_staff

  const [notifications, setNotifications] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [waPhone, setWaPhone] = useState('')
  const [waMessage, setWaMessage] = useState('')

  const loadNotifications = useCallback(async () => {
    setLoading(true)
    try {
      const { data } = await api.get('/accounts/notifications/')
      setNotifications(Array.isArray(data) ? data : data.results || [])
    } catch (err) {
      setError(getApiError(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadNotifications()
  }, [loadNotifications])

  const markRead = async (id) => {
    await api.post(`/accounts/notifications/${id}/mark-read/`)
    loadNotifications()
  }

  const markAllRead = async () => {
    await api.post('/accounts/notifications/mark-all-read/')
    loadNotifications()
  }

  const sendWhatsApp = async (e) => {
    e.preventDefault()
    setError('')
    setNotice('')
    try {
      const { data } = await api.post('/accounts/notifications/send-whatsapp/', {
        phone: waPhone,
        message: waMessage,
      })
      if (data.status === 'sent') setNotice('WhatsApp notification sent!')
      else if (data.status === 'not_configured') {
        setError('WhatsApp Business Cloud API credentials (WHATSAPP_ACCESS_TOKEN, WHATSAPP_PHONE_NUMBER_ID) are not configured in backend/.env.')
      } else {
        setError('WhatsApp delivery failed.')
      }
    } catch (err) {
      setError(getApiError(err))
    }
  }

  return (
    <>
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h2 className="mb-0">Notifications</h2>
        <CButton color="secondary" variant="outline" onClick={markAllRead}>Mark All Read</CButton>
      </div>

      {error && <CAlert color="warning" dismissible onClose={() => setError('')}>{error}</CAlert>}
      {notice && <CAlert color="success" dismissible onClose={() => setNotice('')}>{notice}</CAlert>}

      <CRow className="g-4">
        <CCol lg={isAdmin ? 8 : 12}>
          <CCard>
            <CCardHeader className="fw-semibold">In-App Alerts</CCardHeader>
            <CCardBody>
              {loading ? <CSpinner color="primary" /> : (
                <CTable hover responsive align="middle">
                  <CTableHead>
                    <CTableRow>
                      <CTableHeaderCell>Category</CTableHeaderCell>
                      <CTableHeaderCell>Alert</CTableHeaderCell>
                      <CTableHeaderCell>Time</CTableHeaderCell>
                      <CTableHeaderCell className="text-end">Action</CTableHeaderCell>
                    </CTableRow>
                  </CTableHead>
                  <CTableBody>
                    {notifications.map((n) => (
                      <CTableRow key={n.id} className={n.is_read ? 'opacity-75' : ''}>
                        <CTableDataCell>
                          <CBadge color={n.category === 'LOW_STOCK' ? 'warning' : n.category === 'PAYMENT_ALERT' ? 'danger' : 'info'}>
                            {n.category}
                          </CBadge>
                        </CTableDataCell>
                        <CTableDataCell>
                          <div className="fw-semibold">{n.title}</div>
                          <div className="small text-body-secondary">{n.message}</div>
                        </CTableDataCell>
                        <CTableDataCell className="small">{new Date(n.created_at).toLocaleString()}</CTableDataCell>
                        <CTableDataCell className="text-end">
                          {!n.is_read && (
                            <CButton size="sm" color="primary" variant="outline" onClick={() => markRead(n.id)}>
                              Mark Read
                            </CButton>
                          )}
                        </CTableDataCell>
                      </CTableRow>
                    ))}
                    {!notifications.length && (
                      <CTableRow><CTableDataCell colSpan={4} className="text-center py-4 text-body-secondary">No notifications.</CTableDataCell></CTableRow>
                    )}
                  </CTableBody>
                </CTable>
              )}
            </CCardBody>
          </CCard>
        </CCol>

        {isAdmin && (
          <CCol lg={4}>
            <CCard>
              <CCardHeader className="fw-semibold">WhatsApp Business Alert</CCardHeader>
              <CCardBody>
                <CForm onSubmit={sendWhatsApp} className="d-flex flex-column gap-3">
                  <div>
                    <CFormLabel>Recipient Phone (2547...)</CFormLabel>
                    <CFormInput required placeholder="254712345678" value={waPhone} onChange={(e) => setWaPhone(e.target.value)} />
                  </div>
                  <div>
                    <CFormLabel>Message</CFormLabel>
                    <CFormInput required placeholder="Low stock alert..." value={waMessage} onChange={(e) => setWaMessage(e.target.value)} />
                  </div>
                  <CButton color="success" type="submit">Send WhatsApp Alert</CButton>
                </CForm>
              </CCardBody>
            </CCard>
          </CCol>
        )}
      </CRow>
    </>
  )
}

export default Notifications
