import { useCallback, useEffect, useState } from 'react'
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
import ReceiptModal from '../../components/ReceiptModal'

const Sales = () => {
  const [sales, setSales] = useState([])
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [methodFilter, setMethodFilter] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedSale, setSelectedSale] = useState(null)

  const loadSales = useCallback(async () => {
    setLoading(true)
    try {
      const params = {}
      if (search.trim()) params.search = search.trim()
      if (statusFilter) params.status = statusFilter
      if (methodFilter) params.payment_method = methodFilter
      if (dateFrom) params.date_from = dateFrom
      if (dateTo) params.date_to = dateTo
      const { data } = await api.get('/sales/', { params })
      setSales(Array.isArray(data) ? data : data.results || [])
    } catch (err) {
      setError(getApiError(err))
    } finally {
      setLoading(false)
    }
  }, [search, statusFilter, methodFilter, dateFrom, dateTo])

  useEffect(() => {
    loadSales()
  }, [loadSales])

  return (
    <>
      <h2 className="mb-4">Sales</h2>
      {error && <CAlert color="warning">{error}</CAlert>}

      <CCard className="mb-4">
        <CCardBody>
          <CRow className="g-2">
            <CCol md={4}>
              <CFormInput placeholder="Search receipt # or customer..." value={search} onChange={(e) => setSearch(e.target.value)} />
            </CCol>
            <CCol md={2}>
              <CFormSelect value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="">All Statuses</option>
                <option value="completed">Completed</option>
                <option value="pending">Pending</option>
                <option value="cancelled">Cancelled</option>
              </CFormSelect>
            </CCol>
            <CCol md={2}>
              <CFormSelect value={methodFilter} onChange={(e) => setMethodFilter(e.target.value)}>
                <option value="">All Methods</option>
                <option value="mpesa">M-Pesa</option>
                <option value="cash">Cash</option>
              </CFormSelect>
            </CCol>
            <CCol md={2}>
              <CFormInput type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
            </CCol>
            <CCol md={2}>
              <CFormInput type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
            </CCol>
          </CRow>
        </CCardBody>
      </CCard>

      <CCard>
        <CCardHeader className="fw-semibold">Sales History</CCardHeader>
        <CCardBody>
          {loading ? (
            <CSpinner color="primary" />
          ) : (
            <CTable responsive hover align="middle">
              <CTableHead>
                <CTableRow>
                  <CTableHeaderCell>Receipt</CTableHeaderCell>
                  <CTableHeaderCell>Date</CTableHeaderCell>
                  <CTableHeaderCell>Cashier</CTableHeaderCell>
                  <CTableHeaderCell>Customer</CTableHeaderCell>
                  <CTableHeaderCell>Amount (KES)</CTableHeaderCell>
                  <CTableHeaderCell>Payment</CTableHeaderCell>
                  <CTableHeaderCell>Status</CTableHeaderCell>
                  <CTableHeaderCell className="text-end">Receipt</CTableHeaderCell>
                </CTableRow>
              </CTableHead>
              <CTableBody>
                {sales.map((sale) => (
                  <CTableRow key={sale.id}>
                    <CTableDataCell className="fw-semibold">{sale.receipt_number}</CTableDataCell>
                    <CTableDataCell>{new Date(sale.created_at).toLocaleString()}</CTableDataCell>
                    <CTableDataCell>{sale.cashier_name || '—'}</CTableDataCell>
                    <CTableDataCell>{sale.customer_name || 'Walk-in'}</CTableDataCell>
                    <CTableDataCell>{Number(sale.total).toFixed(2)}</CTableDataCell>
                    <CTableDataCell className="text-uppercase">{sale.payment_method}</CTableDataCell>
                    <CTableDataCell>
                      <CBadge color={sale.status === 'completed' ? 'success' : sale.status === 'cancelled' ? 'danger' : 'warning'}>
                        {sale.status}
                      </CBadge>
                    </CTableDataCell>
                    <CTableDataCell className="text-end">
                      <CButton size="sm" color="info" variant="outline" onClick={() => setSelectedSale(sale)}>
                        View / Print
                      </CButton>
                    </CTableDataCell>
                  </CTableRow>
                ))}
                {!sales.length && (
                  <CTableRow>
                    <CTableDataCell colSpan={8} className="text-center py-4 text-body-secondary">
                      No sales records found.
                    </CTableDataCell>
                  </CTableRow>
                )}
              </CTableBody>
            </CTable>
          )}
        </CCardBody>
      </CCard>

      <ReceiptModal sale={selectedSale} visible={!!selectedSale} onClose={() => setSelectedSale(null)} />
    </>
  )
}

export default Sales
