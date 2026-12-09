import { useEffect, useState } from 'react'
import {
  CAlert,
  CBadge,
  CButton,
  CButtonGroup,
  CCard,
  CCardBody,
  CCardHeader,
  CCol,
  CRow,
  CSpinner,
  CTable,
  CTableBody,
  CTableDataCell,
  CTableHead,
  CTableHeaderCell,
  CTableRow,
} from '@coreui/react'
import { CChartBar, CChartDoughnut, CChartLine } from '@coreui/react-chartjs'
import api, { getApiError } from '../../services/api'

const MetricCard = ({ title, value, subtitle, color = 'primary' }) => (
  <CCard className={`mb-4 border-top border-top-3 border-${color}`}>
    <CCardBody>
      <div className="text-body-secondary small text-uppercase">{title}</div>
      <div className="fs-4 fw-bold mt-1">{value}</div>
      {subtitle && <div className="small text-body-secondary mt-1">{subtitle}</div>}
    </CCardBody>
  </CCard>
)

const Dashboard = () => {
  const [data, setData] = useState(null)
  const [charts, setCharts] = useState(null)
  const [bi, setBi] = useState(null)
  const [revenuePeriod, setRevenuePeriod] = useState('daily')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      api.get('/reports/dashboard/'),
      api.get('/reports/sales-chart/'),
      api.get('/reports/business-intelligence/'),
    ])
      .then(([dashRes, chartRes, biRes]) => {
        setData(dashRes.data)
        setCharts(chartRes.data)
        setBi(biRes.data)
      })
      .catch((err) => setError(getApiError(err)))
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <div className="text-center py-5"><CSpinner color="primary" /></div>

  const revenueSeries =
    revenuePeriod === 'weekly'
      ? (charts?.weekly_revenue || []).map((r) => ({ label: r.week, value: r.revenue }))
      : revenuePeriod === 'monthly'
        ? (charts?.monthly_revenue || []).map((r) => ({ label: r.month, value: r.revenue }))
        : (charts?.daily_sales || []).map((r) => ({ label: r.date.slice(5), value: r.revenue }))

  return (
    <>
      <h2 className="mb-4">Dashboard</h2>
      {error && <CAlert color="warning">{error}</CAlert>}

      {data && (
        <>
          <CRow>
            <CCol sm={6} xl={3}>
              <MetricCard
                title="Today's Revenue"
                value={`KES ${Number(data.today_revenue ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}`}
                subtitle={`${data.today_transactions ?? 0} sales today`}
                color="success"
              />
            </CCol>
            <CCol sm={6} xl={3}>
              <MetricCard
                title="Inventory Value"
                value={`KES ${Number(data.inventory_value ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}`}
                subtitle={`${data.total_products ?? 0} active products`}
                color="primary"
              />
            </CCol>
            <CCol sm={6} xl={3}>
              <MetricCard
                title="Total Transactions"
                value={data.total_transactions ?? 0}
                subtitle={`Gross Profit: KES ${Number(data.gross_profit ?? 0).toLocaleString()}`}
                color="info"
              />
            </CCol>
            <CCol sm={6} xl={3}>
              <MetricCard
                title="Alerts"
                value={`${data.low_stock_count ?? 0} Low Stock`}
                subtitle={`${data.pending_payments ?? 0} pending M-Pesa`}
                color="warning"
              />
            </CCol>
          </CRow>

          <CRow className="g-4 mb-4">
            <CCol lg={8}>
              <CCard className="h-100">
                <CCardHeader className="d-flex justify-content-between align-items-center">
                  <span className="fw-semibold">Sales & Revenue Trend</span>
                  <CButtonGroup size="sm">
                    <CButton color="primary" variant={revenuePeriod === 'daily' ? undefined : 'outline'} onClick={() => setRevenuePeriod('daily')}>Daily</CButton>
                    <CButton color="primary" variant={revenuePeriod === 'weekly' ? undefined : 'outline'} onClick={() => setRevenuePeriod('weekly')}>Weekly</CButton>
                    <CButton color="primary" variant={revenuePeriod === 'monthly' ? undefined : 'outline'} onClick={() => setRevenuePeriod('monthly')}>Monthly</CButton>
                  </CButtonGroup>
                </CCardHeader>
                <CCardBody>
                  <CChartLine
                    data={{
                      labels: revenueSeries.map((i) => i.label),
                      datasets: [
                        {
                          label: 'Revenue (KES)',
                          backgroundColor: 'rgba(50, 31, 219, 0.15)',
                          borderColor: '#321fdb',
                          fill: true,
                          tension: 0.3,
                          data: revenueSeries.map((i) => i.value),
                        },
                      ],
                    }}
                  />
                </CCardBody>
              </CCard>
            </CCol>

            <CCol lg={4}>
              <CCard className="h-100">
                <CCardHeader className="fw-semibold">Payment Methods</CCardHeader>
                <CCardBody className="d-flex align-items-center justify-content-center">
                  <CChartDoughnut
                    data={{
                      labels: (charts?.payment_methods || []).map((m) => m.method.toUpperCase()),
                      datasets: [
                        {
                          data: (charts?.payment_methods || []).map((m) => m.total),
                          backgroundColor: ['#2eb85c', '#3399ff', '#f9b115'],
                        },
                      ],
                    }}
                  />
                </CCardBody>
              </CCard>
            </CCol>
          </CRow>

          <CRow className="g-4">
            <CCol lg={6}>
              <CCard className="h-100">
                <CCardHeader className="fw-semibold">Best-Selling Products</CCardHeader>
                <CCardBody>
                  <CChartBar
                    data={{
                      labels: (charts?.best_selling_products || []).map((p) => p.name),
                      datasets: [
                        {
                          label: 'Units Sold',
                          backgroundColor: '#3399ff',
                          data: (charts?.best_selling_products || []).map((p) => p.quantity),
                        },
                      ],
                    }}
                  />
                </CCardBody>
              </CCard>
            </CCol>

            <CCol lg={6}>
              <CCard className="h-100">
                <CCardHeader className="fw-semibold">Low Stock Products</CCardHeader>
                <CCardBody>
                  <CTable small hover responsive>
                    <CTableHead>
                      <CTableRow>
                        <CTableHeaderCell>Product</CTableHeaderCell>
                        <CTableHeaderCell>SKU</CTableHeaderCell>
                        <CTableHeaderCell>Stock</CTableHeaderCell>
                        <CTableHeaderCell>Min Level</CTableHeaderCell>
                      </CTableRow>
                    </CTableHead>
                    <CTableBody>
                      {(data.low_stock_products || []).map((p) => (
                        <CTableRow key={p.id}>
                          <CTableDataCell>{p.name}</CTableDataCell>
                          <CTableDataCell>{p.sku}</CTableDataCell>
                          <CTableDataCell><CBadge color={p.stock_quantity === 0 ? 'danger' : 'warning'}>{p.stock_quantity}</CBadge></CTableDataCell>
                          <CTableDataCell>{p.reorder_level}</CTableDataCell>
                        </CTableRow>
                      ))}
                      {!(data.low_stock_products || []).length && (
                        <CTableRow><CTableDataCell colSpan={4} className="text-center text-body-secondary">All products are well stocked.</CTableDataCell></CTableRow>
                      )}
                    </CTableBody>
                  </CTable>
                </CCardBody>
              </CCard>
            </CCol>
          </CRow>

          {bi && (
            <CRow className="g-4 mt-1">
              <CCol lg={4}>
                <CCard className="h-100">
                  <CCardHeader className="fw-semibold">Profit &amp; COGS Summary</CCardHeader>
                  <CCardBody className="d-flex flex-column gap-2">
                    <div className="d-flex justify-content-between"><span>Total Revenue</span><strong>KES {Number(bi.revenue).toLocaleString(undefined, { minimumFractionDigits: 2 })}</strong></div>
                    <div className="d-flex justify-content-between"><span>Cost of Goods Sold</span><strong>KES {Number(bi.cogs).toLocaleString(undefined, { minimumFractionDigits: 2 })}</strong></div>
                    <div className="d-flex justify-content-between border-top pt-2"><span>Gross Profit</span><strong className="text-success">KES {Number(bi.gross_profit).toLocaleString(undefined, { minimumFractionDigits: 2 })}</strong></div>
                    <div className="d-flex justify-content-between"><span>Gross Margin</span><CBadge color="info">{bi.gross_margin_pct}%</CBadge></div>
                  </CCardBody>
                </CCard>
              </CCol>

              <CCol lg={8}>
                <CCard className="h-100">
                  <CCardHeader className="fw-semibold">Stock Replenishment Recommendations</CCardHeader>
                  <CCardBody>
                    <CTable small hover responsive>
                      <CTableHead>
                        <CTableRow>
                          <CTableHeaderCell>Product</CTableHeaderCell>
                          <CTableHeaderCell>Stock</CTableHeaderCell>
                          <CTableHeaderCell>30d Sold</CTableHeaderCell>
                          <CTableHeaderCell>Days Left</CTableHeaderCell>
                          <CTableHeaderCell>Suggested Order</CTableHeaderCell>
                        </CTableRow>
                      </CTableHead>
                      <CTableBody>
                        {(bi.replenishment_recommendations || []).map((r) => (
                          <CTableRow key={r.id}>
                            <CTableDataCell className="fw-semibold">{r.name}</CTableDataCell>
                            <CTableDataCell><CBadge color="warning">{r.current_stock}</CBadge></CTableDataCell>
                            <CTableDataCell>{r.sold_30_days}</CTableDataCell>
                            <CTableDataCell>{r.days_of_stock_left ?? '—'}</CTableDataCell>
                            <CTableDataCell><CBadge color="primary">+{r.recommended_order_qty}</CBadge></CTableDataCell>
                          </CTableRow>
                        ))}
                        {!(bi.replenishment_recommendations || []).length && (
                          <CTableRow><CTableDataCell colSpan={5} className="text-center text-body-secondary">No immediate replenishment needed.</CTableDataCell></CTableRow>
                        )}
                      </CTableBody>
                    </CTable>
                  </CCardBody>
                </CCard>
              </CCol>
            </CRow>
          )}
        </>
      )}
    </>
  )
}

export default Dashboard
