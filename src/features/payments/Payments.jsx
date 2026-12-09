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
  CFormInput,
  CFormSelect,
  CModal,
  CModalBody,
  CModalHeader,
  CModalTitle,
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

const STATUS_COLOR = {
  success: 'success',
  completed: 'success',
  pending: 'warning',
  failed: 'danger',
  cancelled: 'secondary',
  timeout: 'dark',
}

const Payments = () => {
  const user = useSelector((state) => state.user)
  const isAdmin = user?.role === 'ADMIN' || user?.is_staff
  const [payments, setPayments] = useState([])
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [detailTx, setDetailTx] = useState(null)

  const loadPayments = useCallback(async () => {
    setLoading(true)
    try {
      const params = {}
      if (search.trim()) params.search = search.trim()
      if (statusFilter) params.status = statusFilter
      if (dateFrom) params.date_from = dateFrom
      if (dateTo) params.date_to = dateTo
      const { data } = await api.get('/payments/', { params })
      setPayments(Array.isArray(data) ? data : data.results || [])
    } catch (err) {
      setError(getApiError(err))
    } finally {
      setLoading(false)
    }
  }, [search, statusFilter, dateFrom, dateTo])

  useEffect(() => {
    loadPayments()
  }, [loadPayments])

  const verifyStatus = async (payment) => {
    setError('')
    setNotice('')
    try {
      const { data } = await api.post(`/payments/${payment.id}/query-status/`)
      setNotice(`Transaction ${data.transaction_reference} status: ${data.status.toUpperCase()}`)
      loadPayments()
    } catch (err) {
      setError(getApiError(err))
    }
  }

  const runReconcile = async () => {
    setError('')
    setNotice('')
    try {
      const { data } = await api.post('/payments/reconcile/')
      setNotice(
        `Reconciliation complete: ${data.reconciled_count} matched, ${data.discrepancies.length} discrepancies, ${data.unmatched_non_success_count} non-success.`,
      )
      loadPayments()
    } catch (err) {
      setError(getApiError(err))
    }
  }

  return (
    <>
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h2 className="mb-0">M-Pesa Payments</h2>
        {isAdmin && (
          <CButton color="primary" onClick={runReconcile}>
            Reconcile Transactions
          </CButton>
        )}
      </div>
      {error && <CAlert color="danger" dismissible onClose={() => setError('')}>{error}</CAlert>}
      {notice && <CAlert color="info" dismissible onClose={() => setNotice('')}>{notice}</CAlert>}

      <CCard className="mb-4">
        <CCardBody>
          <CRow className="g-2">
            <CCol md={4}>
              <CFormInput placeholder="Search reference, M-Pesa receipt, phone..." value={search} onChange={(e) => setSearch(e.target.value)} />
            </CCol>
            <CCol md={3}>
              <CFormSelect value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="">All Statuses</option>
                <option value="pending">Pending</option>
                <option value="success">Success</option>
                <option value="failed">Failed</option>
                <option value="cancelled">Cancelled</option>
                <option value="timeout">Timeout</option>
              </CFormSelect>
            </CCol>
            <CCol md={2}>
              <CFormInput type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
            </CCol>
            <CCol md={3}>
              <CFormInput type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
            </CCol>
          </CRow>
        </CCardBody>
      </CCard>

      <CCard>
        <CCardHeader className="fw-semibold">Payment Transactions</CCardHeader>
        <CCardBody>
          {loading ? (
            <CSpinner color="primary" />
          ) : (
            <CTable responsive hover align="middle">
              <CTableHead>
                <CTableRow>
                  <CTableHeaderCell>Ref</CTableHeaderCell>
                  <CTableHeaderCell>Sale</CTableHeaderCell>
                  <CTableHeaderCell>M-Pesa Receipt</CTableHeaderCell>
                  <CTableHeaderCell>Phone</CTableHeaderCell>
                  <CTableHeaderCell>Amount (KES)</CTableHeaderCell>
                  <CTableHeaderCell>Status</CTableHeaderCell>
                  <CTableHeaderCell>Reconciled</CTableHeaderCell>
                  <CTableHeaderCell>Date</CTableHeaderCell>
                  <CTableHeaderCell className="text-end">Actions</CTableHeaderCell>
                </CTableRow>
              </CTableHead>
              <CTableBody>
                {payments.map((payment) => (
                  <CTableRow key={payment.id}>
                    <CTableDataCell className="fw-semibold">{payment.transaction_reference}</CTableDataCell>
                    <CTableDataCell>{payment.sale_receipt || `#${payment.sale}`}</CTableDataCell>
                    <CTableDataCell>{payment.mpesa_receipt_number || '—'}</CTableDataCell>
                    <CTableDataCell>{payment.phone_number}</CTableDataCell>
                    <CTableDataCell>{Number(payment.amount).toFixed(2)}</CTableDataCell>
                    <CTableDataCell>
                      <CBadge color={STATUS_COLOR[payment.status] || 'secondary'} className="text-uppercase">
                        {payment.status}
                      </CBadge>
                    </CTableDataCell>
                    <CTableDataCell>
                      <CBadge color={payment.reconciled ? 'success' : 'secondary'}>
                        {payment.reconciled ? 'Matched' : 'Unmatched'}
                      </CBadge>
                    </CTableDataCell>
                    <CTableDataCell>{new Date(payment.created_at).toLocaleString()}</CTableDataCell>
                    <CTableDataCell className="text-end">
                      <div className="d-inline-flex gap-1">
                        <CButton size="sm" color="info" variant="outline" onClick={() => setDetailTx(payment)}>
                          Details
                        </CButton>
                        {payment.status === 'pending' && (
                          <CButton size="sm" color="warning" variant="outline" onClick={() => verifyStatus(payment)}>
                            Check Status
                          </CButton>
                        )}
                      </div>
                    </CTableDataCell>
                  </CTableRow>
                ))}
                {!payments.length && (
                  <CTableRow>
                    <CTableDataCell colSpan={8} className="text-center py-4 text-body-secondary">
                      No M-Pesa transactions found.
                    </CTableDataCell>
                  </CTableRow>
                )}
              </CTableBody>
            </CTable>
          )}
        </CCardBody>
      </CCard>

      <CModal visible={!!detailTx} onClose={() => setDetailTx(null)}>
        <CModalHeader><CModalTitle>Transaction {detailTx?.transaction_reference}</CModalTitle></CModalHeader>
        <CModalBody>
          {detailTx && (
            <dl className="row mb-0">
              <dt className="col-sm-5">Sale Receipt</dt><dd className="col-sm-7">{detailTx.sale_receipt}</dd>
              <dt className="col-sm-5">M-Pesa Receipt</dt><dd className="col-sm-7">{detailTx.mpesa_receipt_number || '—'}</dd>
              <dt className="col-sm-5">Phone Number</dt><dd className="col-sm-7">{detailTx.phone_number}</dd>
              <dt className="col-sm-5">Amount</dt><dd className="col-sm-7">KES {Number(detailTx.amount).toFixed(2)}</dd>
              <dt className="col-sm-5">Status</dt><dd className="col-sm-7 text-uppercase">{detailTx.status}</dd>
              <dt className="col-sm-5">CheckoutRequestID</dt><dd className="col-sm-7 small">{detailTx.checkout_request_id || '—'}</dd>
              <dt className="col-sm-5">Result Code</dt><dd className="col-sm-7">{detailTx.result_code || '—'}</dd>
              <dt className="col-sm-5">Result Description</dt><dd className="col-sm-7">{detailTx.result_description || '—'}</dd>
            </dl>
          )}
        </CModalBody>
      </CModal>
    </>
  )
}

export default Payments
