import { useCallback, useEffect, useState } from 'react'
import {
  CAlert,
  CBadge,
  CButton,
  CCard,
  CCardBody,
  CCardHeader,
  CForm,
  CFormInput,
  CFormLabel,
  CModal,
  CModalBody,
  CModalFooter,
  CModalHeader,
  CModalTitle,
  CSpinner,
  CTable,
  CTableBody,
  CTableDataCell,
  CTableHead,
  CTableHeaderCell,
  CTableRow,
} from '@coreui/react'
import api, { getApiError } from '../../services/api'

const Customers = () => {
  const [customers, setCustomers] = useState([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState({ name: '', phone: '', email: '' })

  const [historyCustomer, setHistoryCustomer] = useState(null)
  const [historySales, setHistorySales] = useState([])
  const [historyLoading, setHistoryLoading] = useState(false)

  const loadCustomers = useCallback(async () => {
    setLoading(true)
    try {
      const { data } = await api.get('/sales/customers/', { params: search ? { search } : {} })
      setCustomers(Array.isArray(data) ? data : data.results || [])
    } catch (err) {
      setError(getApiError(err))
    } finally {
      setLoading(false)
    }
  }, [search])

  useEffect(() => {
    loadCustomers()
  }, [loadCustomers])

  const openModal = (cust = null) => {
    setEditing(cust)
    setForm(cust ? { name: cust.name, phone: cust.phone, email: cust.email || '' } : { name: '', phone: '', email: '' })
    setModalOpen(true)
  }

  const handleSave = async (e) => {
    e.preventDefault()
    setError('')
    try {
      if (editing) {
        await api.put(`/sales/customers/${editing.id}/`, form)
        setNotice('Customer updated.')
      } else {
        await api.post('/sales/customers/', form)
        setNotice('Customer registered.')
      }
      setModalOpen(false)
      loadCustomers()
    } catch (err) {
      setError(getApiError(err))
    }
  }

  const viewHistory = async (cust) => {
    setHistoryCustomer(cust)
    setHistoryLoading(true)
    try {
      const { data } = await api.get(`/sales/customers/${cust.id}/sales/`)
      setHistorySales(Array.isArray(data) ? data : data.results || [])
    } catch (err) {
      setError(getApiError(err))
    } finally {
      setHistoryLoading(false)
    }
  }

  return (
    <>
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h2 className="mb-0">Customers</h2>
        <CButton color="primary" onClick={() => openModal()}>+ Register Customer</CButton>
      </div>

      {error && <CAlert color="danger" dismissible onClose={() => setError('')}>{error}</CAlert>}
      {notice && <CAlert color="success" dismissible onClose={() => setNotice('')}>{notice}</CAlert>}

      <CCard className="mb-4">
        <CCardBody>
          <CFormInput
            placeholder="Search customers by name, phone, or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ maxWidth: 380 }}
          />
        </CCardBody>
      </CCard>

      <CCard>
        <CCardHeader className="fw-semibold">Customer Directory</CCardHeader>
        <CCardBody>
          {loading ? <CSpinner color="primary" /> : (
            <CTable hover responsive align="middle">
              <CTableHead>
                <CTableRow>
                  <CTableHeaderCell>Full Name</CTableHeaderCell>
                  <CTableHeaderCell>Phone</CTableHeaderCell>
                  <CTableHeaderCell>Email</CTableHeaderCell>
                  <CTableHeaderCell>Purchases</CTableHeaderCell>
                  <CTableHeaderCell>Registered</CTableHeaderCell>
                  <CTableHeaderCell className="text-end">Actions</CTableHeaderCell>
                </CTableRow>
              </CTableHead>
              <CTableBody>
                {customers.map((c) => (
                  <CTableRow key={c.id}>
                    <CTableDataCell className="fw-semibold">{c.name}</CTableDataCell>
                    <CTableDataCell>{c.phone}</CTableDataCell>
                    <CTableDataCell>{c.email || '—'}</CTableDataCell>
                    <CTableDataCell><CBadge color="info">{c.purchase_count ?? 0}</CBadge></CTableDataCell>
                    <CTableDataCell>{new Date(c.created_at).toLocaleDateString()}</CTableDataCell>
                    <CTableDataCell className="text-end">
                      <div className="d-inline-flex gap-1">
                        <CButton size="sm" color="info" variant="outline" onClick={() => viewHistory(c)}>History</CButton>
                        <CButton size="sm" color="primary" variant="outline" onClick={() => openModal(c)}>Edit</CButton>
                      </div>
                    </CTableDataCell>
                  </CTableRow>
                ))}
                {!customers.length && (
                  <CTableRow><CTableDataCell colSpan={6} className="text-center py-4 text-body-secondary">No customers found.</CTableDataCell></CTableRow>
                )}
              </CTableBody>
            </CTable>
          )}
        </CCardBody>
      </CCard>

      <CModal visible={modalOpen} onClose={() => setModalOpen(false)}>
        <CModalHeader><CModalTitle>{editing ? 'Edit Customer' : 'Register Customer'}</CModalTitle></CModalHeader>
        <CForm onSubmit={handleSave}>
          <CModalBody className="d-flex flex-column gap-3">
            <div>
              <CFormLabel>Full Name</CFormLabel>
              <CFormInput required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div>
              <CFormLabel>Phone Number</CFormLabel>
              <CFormInput required placeholder="07XXXXXXXX or 2547XXXXXXXX" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
            <div>
              <CFormLabel>Email (optional)</CFormLabel>
              <CFormInput type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
          </CModalBody>
          <CModalFooter>
            <CButton color="secondary" variant="outline" onClick={() => setModalOpen(false)}>Cancel</CButton>
            <CButton color="primary" type="submit">Save</CButton>
          </CModalFooter>
        </CForm>
      </CModal>

      <CModal visible={!!historyCustomer} onClose={() => setHistoryCustomer(null)} size="lg">
        <CModalHeader><CModalTitle>Purchase History — {historyCustomer?.name}</CModalTitle></CModalHeader>
        <CModalBody>
          {historyLoading ? <CSpinner color="primary" /> : (
            <CTable responsive>
              <CTableHead>
                <CTableRow>
                  <CTableHeaderCell>Receipt</CTableHeaderCell>
                  <CTableHeaderCell>Date</CTableHeaderCell>
                  <CTableHeaderCell>Method</CTableHeaderCell>
                  <CTableHeaderCell>Status</CTableHeaderCell>
                  <CTableHeaderCell>Total (KES)</CTableHeaderCell>
                </CTableRow>
              </CTableHead>
              <CTableBody>
                {historySales.map((s) => (
                  <CTableRow key={s.id}>
                    <CTableDataCell>{s.receipt_number}</CTableDataCell>
                    <CTableDataCell>{new Date(s.created_at).toLocaleString()}</CTableDataCell>
                    <CTableDataCell>{s.payment_method}</CTableDataCell>
                    <CTableDataCell><CBadge color={s.status === 'completed' ? 'success' : 'warning'}>{s.status}</CBadge></CTableDataCell>
                    <CTableDataCell>{Number(s.total).toFixed(2)}</CTableDataCell>
                  </CTableRow>
                ))}
                {!historySales.length && (
                  <CTableRow><CTableDataCell colSpan={5} className="text-center py-3 text-body-secondary">No purchases yet.</CTableDataCell></CTableRow>
                )}
              </CTableBody>
            </CTable>
          )}
        </CModalBody>
      </CModal>
    </>
  )
}

export default Customers
