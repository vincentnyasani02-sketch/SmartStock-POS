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

const Reports = () => {
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [salesReport, setSalesReport] = useState(null)
  const [inventoryReport, setInventoryReport] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const loadReports = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const params = {}
      if (dateFrom) params.date_from = dateFrom
      if (dateTo) params.date_to = dateTo
      const [salesRes, invRes] = await Promise.all([
        api.get('/reports/sales/', { params }),
        api.get('/reports/inventory/'),
      ])
      setSalesReport(salesRes.data)
      setInventoryReport(invRes.data)
    } catch (err) {
      setError(getApiError(err))
    } finally {
      setLoading(false)
    }
  }, [dateFrom, dateTo])

  useEffect(() => {
    loadReports()
  }, [loadReports])

  const exportCsv = async () => {
    try {
      const params = {}
      if (dateFrom) params.date_from = dateFrom
      if (dateTo) params.date_to = dateTo
      const response = await api.get('/reports/export/csv/', { params, responseType: 'blob' })
      const url = window.URL.createObjectURL(new Blob([response.data]))
      const link = document.createElement('a')
      link.href = url
      link.setAttribute('download', 'smartstock_sales_report.csv')
      document.body.appendChild(link)
      link.click()
      link.remove()
    } catch (err) {
      setError(getApiError(err))
    }
  }

  return (
    <>
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-2">
        <h2 className="mb-0">Reports</h2>
        <div className="d-flex gap-2">
          <CButton color="success" variant="outline" onClick={exportCsv}>Export CSV</CButton>
          <CButton color="primary" variant="outline" onClick={() => window.print()}>Print Report</CButton>
        </div>
      </div>

      {error && <CAlert color="warning">{error}</CAlert>}

      <CCard className="mb-4">
        <CCardBody>
          <CRow className="g-2 align-items-end">
            <CCol sm={4}>
              <label className="form-label">From Date</label>
              <CFormInput type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
            </CCol>
            <CCol sm={4}>
              <label className="form-label">To Date</label>
              <CFormInput type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
            </CCol>
            <CCol sm={4}>
              <CButton color="secondary" variant="outline" onClick={() => { setDateFrom(''); setDateTo('') }}>
                Clear Filters
              </CButton>
            </CCol>
          </CRow>
        </CCardBody>
      </CCard>

      {loading ? (
        <CSpinner color="primary" />
      ) : (
        <CRow className="g-4">
          <CCol lg={7}>
            <CCard className="h-100">
              <CCardHeader className="fw-semibold d-flex justify-content-between">
                <span>Sales Report</span>
                <span>
                  Total: KES {Number(salesReport?.total_revenue ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })} ({salesReport?.transaction_count ?? 0} sales)
                </span>
              </CCardHeader>
              <CCardBody>
                <CTable small hover responsive>
                  <CTableHead>
                    <CTableRow>
                      <CTableHeaderCell>Receipt</CTableHeaderCell>
                      <CTableHeaderCell>Cashier</CTableHeaderCell>
                      <CTableHeaderCell>Method</CTableHeaderCell>
                      <CTableHeaderCell>Total (KES)</CTableHeaderCell>
                      <CTableHeaderCell>Date</CTableHeaderCell>
                    </CTableRow>
                  </CTableHead>
                  <CTableBody>
                    {(salesReport?.sales || []).map((s) => (
                      <CTableRow key={s.id}>
                        <CTableDataCell>{s.receipt_number}</CTableDataCell>
                        <CTableDataCell>{s.cashier}</CTableDataCell>
                        <CTableDataCell className="text-uppercase">{s.payment_method}</CTableDataCell>
                        <CTableDataCell>{Number(s.total).toFixed(2)}</CTableDataCell>
                        <CTableDataCell>{new Date(s.created_at).toLocaleDateString()}</CTableDataCell>
                      </CTableRow>
                    ))}
                    {!(salesReport?.sales || []).length && (
                      <CTableRow><CTableDataCell colSpan={5} className="text-center text-body-secondary">No sales in selected range.</CTableDataCell></CTableRow>
                    )}
                  </CTableBody>
                </CTable>
              </CCardBody>
            </CCard>
          </CCol>

          <CCol lg={5}>
            <CCard className="h-100">
              <CCardHeader className="fw-semibold">Inventory Valuation & Low Stock</CCardHeader>
              <CCardBody>
                <div className="mb-3">
                  <div>Active Products: <strong>{inventoryReport?.product_count ?? 0}</strong></div>
                  <div>Cost Valuation: <strong>KES {Number(inventoryReport?.cost_value ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</strong></div>
                  <div>Retail Valuation: <strong>KES {Number(inventoryReport?.retail_value ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</strong></div>
                  <div>Low Stock Items: <CBadge color="warning">{inventoryReport?.low_stock_count ?? 0}</CBadge></div>
                </div>
                <CTable small hover responsive>
                  <CTableHead>
                    <CTableRow>
                      <CTableHeaderCell>Product</CTableHeaderCell>
                      <CTableHeaderCell>Stock</CTableHeaderCell>
                      <CTableHeaderCell>Min</CTableHeaderCell>
                    </CTableRow>
                  </CTableHead>
                  <CTableBody>
                    {(inventoryReport?.low_stock_items || []).map((item) => (
                      <CTableRow key={item.id}>
                        <CTableDataCell>{item.name}</CTableDataCell>
                        <CTableDataCell><CBadge color={item.stock_quantity === 0 ? 'danger' : 'warning'}>{item.stock_quantity}</CBadge></CTableDataCell>
                        <CTableDataCell>{item.reorder_level}</CTableDataCell>
                      </CTableRow>
                    ))}
                  </CTableBody>
                </CTable>
              </CCardBody>
            </CCard>
          </CCol>
        </CRow>
      )}
    </>
  )
}

export default Reports
