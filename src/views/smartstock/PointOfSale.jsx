import { useCallback, useEffect, useRef, useState } from 'react'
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
  CFormSelect,
  CModal,
  CModalBody,
  CModalFooter,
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
import ReceiptModal from '../../components/ReceiptModal'

const PointOfSale = () => {
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [customers, setCustomers] = useState([])
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [cart, setCart] = useState([])
  const [selectedCustomer, setSelectedCustomer] = useState('')
  const [paymentMethod, setPaymentMethod] = useState('mpesa')
  const [phone, setPhone] = useState('')
  const [discount, setDiscount] = useState(0)

  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const [pendingSale, setPendingSale] = useState(null)
  const [paymentTx, setPaymentTx] = useState(null)
  const [receiptSale, setReceiptSale] = useState(null)

  const [custModalOpen, setCustModalOpen] = useState(false)
  const [newCustomer, setNewCustomer] = useState({ name: '', phone: '', email: '' })

  const pollTimerRef = useRef(null)

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [prodRes, catRes, custRes] = await Promise.all([
        api.get('/inventory/products/'),
        api.get('/inventory/categories/'),
        api.get('/sales/customers/'),
      ])
      setProducts(Array.isArray(prodRes.data) ? prodRes.data : prodRes.data.results || [])
      setCategories(Array.isArray(catRes.data) ? catRes.data : catRes.data.results || [])
      setCustomers(Array.isArray(custRes.data) ? custRes.data : custRes.data.results || [])
    } catch (err) {
      setError(getApiError(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
    return () => {
      if (pollTimerRef.current) clearInterval(pollTimerRef.current)
    }
  }, [loadData])

  const filteredProducts = products.filter((p) => {
    const matchesCat = !categoryFilter || String(p.category) === categoryFilter
    const q = search.trim().toLowerCase()
    const matchesSearch =
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.sku.toLowerCase().includes(q) ||
      (p.barcode || '').toLowerCase().includes(q)
    return matchesCat && matchesSearch
  })

  const addToCart = (product) => {
    setError('')
    const available = Number(product.stock_quantity || 0)
    if (available <= 0) {
      setError(`${product.name} is out of stock.`)
      return
    }
    setCart((current) => {
      const existing = current.find((item) => item.id === product.id)
      if (existing) {
        if (existing.quantity + 1 > available) {
          setError(`Only ${available} units of ${product.name} available.`)
          return current
        }
        return current.map((item) =>
          item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item,
        )
      }
      return [...current, { ...product, quantity: 1 }]
    })
  }

  const updateCartQty = (productId, delta) => {
    setError('')
    setCart((current) =>
      current
        .map((item) => {
          if (item.id !== productId) return item
          const nextQty = item.quantity + delta
          if (nextQty <= 0) return null
          if (nextQty > Number(item.stock_quantity || 0)) {
            setError(`Only ${item.stock_quantity} units of ${item.name} available.`)
            return item
          }
          return { ...item, quantity: nextQty }
        })
        .filter(Boolean),
    )
  }

  const removeFromCart = (productId) => {
    setCart((current) => current.filter((item) => item.id !== productId))
  }

  const subtotal = cart.reduce((sum, item) => sum + Number(item.selling_price) * item.quantity, 0)
  const numericDiscount = Math.max(0, Math.min(subtotal, Number(discount) || 0))
  const total = Math.max(0, subtotal - numericDiscount)

  const checkPaymentStatus = useCallback(
    async (txId, saleId) => {
      try {
        const { data } = await api.post(`/payments/${txId}/query-status/`)
        setPaymentTx(data)
        if (data.status === 'success') {
          if (pollTimerRef.current) clearInterval(pollTimerRef.current)
          setMessage(`M-Pesa payment confirmed! Receipt: ${data.mpesa_receipt_number || 'Recorded'}`)
          const saleRes = await api.get(`/sales/${saleId}/`)
          setReceiptSale(saleRes.data)
          setPendingSale(null)
          setCart([])
          setDiscount(0)
          loadData()
        } else if (['failed', 'cancelled', 'timeout'].includes(data.status)) {
          if (pollTimerRef.current) clearInterval(pollTimerRef.current)
          setError(`Payment ${data.status}: ${data.result_description || 'Transaction was not completed.'}`)
        }
      } catch {
        // Ignore transient query errors while polling
      }
    },
    [loadData],
  )

  const initiateMpesaPush = async (saleObj) => {
    const { data: tx } = await api.post('/payments/stk-push/', {
      sale: saleObj.id,
      phone_number: phone,
    })
    setPaymentTx(tx)
    setMessage('M-Pesa STK Push sent! Ask customer to enter their M-Pesa PIN on their phone.')

    if (pollTimerRef.current) clearInterval(pollTimerRef.current)
    let attempts = 0
    pollTimerRef.current = setInterval(() => {
      attempts += 1
      if (attempts > 15) {
        clearInterval(pollTimerRef.current)
        return
      }
      checkPaymentStatus(tx.id, saleObj.id)
    }, 4000)
  }

  const completeSale = async () => {
    if (!cart.length) return
    if (paymentMethod === 'mpesa' && !phone.trim()) {
      setError('Enter the customer M-Pesa phone number (e.g. 0712345678).')
      return
    }

    setSubmitting(true)
    setError('')
    setMessage('')
    try {
      let saleObj = pendingSale
      if (!saleObj) {
        const payload = {
          items: cart.map((item) => ({ product: item.id, quantity: item.quantity })),
          payment_method: paymentMethod,
          discount: numericDiscount.toFixed(2),
        }
        if (selectedCustomer) payload.customer = Number(selectedCustomer)
        const saleResponse = await api.post('/sales/', payload)
        saleObj = saleResponse.data
      }

      if (paymentMethod === 'mpesa') {
        setPendingSale(saleObj)
        await initiateMpesaPush(saleObj)
      } else {
        setMessage(`Cash sale ${saleObj.receipt_number} completed.`)
        setReceiptSale(saleObj)
        setCart([])
        setDiscount(0)
        setPendingSale(null)
        loadData()
      }
    } catch (err) {
      setError(getApiError(err))
    } finally {
      setSubmitting(false)
    }
  }

  const handleQuickCustomer = async (e) => {
    e.preventDefault()
    try {
      const { data } = await api.post('/sales/customers/', newCustomer)
      setCustomers((prev) => [...prev, data])
      setSelectedCustomer(String(data.id))
      setCustModalOpen(false)
      setNewCustomer({ name: '', phone: '', email: '' })
    } catch (err) {
      setError(getApiError(err))
    }
  }

  return (
    <>
      <h2 className="mb-4">Point of Sale</h2>
      {error && <CAlert color="danger" dismissible onClose={() => setError('')}>{error}</CAlert>}
      {message && <CAlert color="success" dismissible onClose={() => setMessage('')}>{message}</CAlert>}

      <CRow className="g-4">
        {/* Product Selection */}
        <CCol lg={7}>
          <CCard className="h-100">
            <CCardHeader className="fw-semibold">Select Products</CCardHeader>
            <CCardBody>
              <CRow className="g-2 mb-3">
                <CCol sm={7}>
                  <CFormInput
                    placeholder="Search name, SKU, or barcode..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </CCol>
                <CCol sm={5}>
                  <CFormSelect value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
                    <option value="">All Categories</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </CFormSelect>
                </CCol>
              </CRow>

              {loading ? (
                <div className="text-center py-4"><CSpinner color="primary" /></div>
              ) : (
                <CTable hover responsive align="middle" small>
                  <CTableHead>
                    <CTableRow>
                      <CTableHeaderCell>Product</CTableHeaderCell>
                      <CTableHeaderCell>Price (KES)</CTableHeaderCell>
                      <CTableHeaderCell>Available</CTableHeaderCell>
                      <CTableHeaderCell className="text-end">Add</CTableHeaderCell>
                    </CTableRow>
                  </CTableHead>
                  <CTableBody>
                    {filteredProducts.map((p) => (
                      <CTableRow key={p.id}>
                        <CTableDataCell>
                          <div className="fw-semibold">{p.name}</div>
                          <div className="small text-body-secondary">{p.sku}</div>
                        </CTableDataCell>
                        <CTableDataCell>{Number(p.selling_price).toFixed(2)}</CTableDataCell>
                        <CTableDataCell>
                          <CBadge color={p.stock_quantity > 5 ? 'success' : p.stock_quantity > 0 ? 'warning' : 'danger'}>
                            {p.stock_quantity}
                          </CBadge>
                        </CTableDataCell>
                        <CTableDataCell className="text-end">
                          <CButton size="sm" color="primary" disabled={p.stock_quantity <= 0} onClick={() => addToCart(p)}>
                            + Add
                          </CButton>
                        </CTableDataCell>
                      </CTableRow>
                    ))}
                    {!filteredProducts.length && (
                      <CTableRow>
                        <CTableDataCell colSpan={4} className="text-center py-4 text-body-secondary">
                          No matching products found.
                        </CTableDataCell>
                      </CTableRow>
                    )}
                  </CTableBody>
                </CTable>
              )}
            </CCardBody>
          </CCard>
        </CCol>

        {/* Cart & Checkout */}
        <CCol lg={5}>
          <CCard className="h-100">
            <CCardHeader className="fw-semibold d-flex justify-content-between align-items-center">
              <span>Current Cart</span>
              {pendingSale && <CBadge color="warning">Pending Payment: {pendingSale.receipt_number}</CBadge>}
            </CCardHeader>
            <CCardBody className="d-flex flex-column gap-3">
              <div className="d-flex gap-2">
                <CFormSelect value={selectedCustomer} onChange={(e) => setSelectedCustomer(e.target.value)}>
                  <option value="">Walk-in Customer</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>{c.name} ({c.phone})</option>
                  ))}
                </CFormSelect>
                <CButton color="secondary" variant="outline" onClick={() => setCustModalOpen(true)}>+ New</CButton>
              </div>

              <CTable small responsive align="middle">
                <CTableHead>
                  <CTableRow>
                    <CTableHeaderCell>Item</CTableHeaderCell>
                    <CTableHeaderCell>Qty</CTableHeaderCell>
                    <CTableHeaderCell className="text-end">Subtotal</CTableHeaderCell>
                    <CTableHeaderCell></CTableHeaderCell>
                  </CTableRow>
                </CTableHead>
                <CTableBody>
                  {cart.map((item) => (
                    <CTableRow key={item.id}>
                      <CTableDataCell>
                        <div className="fw-semibold">{item.name}</div>
                        <small className="text-body-secondary">KES {Number(item.selling_price).toFixed(2)}</small>
                      </CTableDataCell>
                      <CTableDataCell>
                        <div className="d-inline-flex align-items-center gap-1">
                          <CButton size="sm" color="secondary" variant="outline" onClick={() => updateCartQty(item.id, -1)}>-</CButton>
                          <span className="px-1">{item.quantity}</span>
                          <CButton size="sm" color="secondary" variant="outline" onClick={() => updateCartQty(item.id, 1)}>+</CButton>
                        </div>
                      </CTableDataCell>
                      <CTableDataCell className="text-end">
                        {(Number(item.selling_price) * item.quantity).toFixed(2)}
                      </CTableDataCell>
                      <CTableDataCell className="text-end">
                        <CButton size="sm" color="danger" variant="ghost" onClick={() => removeFromCart(item.id)}>×</CButton>
                      </CTableDataCell>
                    </CTableRow>
                  ))}
                  {!cart.length && (
                    <CTableRow>
                      <CTableDataCell colSpan={4} className="text-center py-4 text-body-secondary">
                        Cart is empty. Select products on the left.
                      </CTableDataCell>
                    </CTableRow>
                  )}
                </CTableBody>
              </CTable>

              <CRow className="g-2">
                <CCol sm={6}>
                  <CFormLabel>Payment Method</CFormLabel>
                  <CFormSelect value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} disabled={!!pendingSale}>
                    <option value="mpesa">M-Pesa (STK Push)</option>
                    <option value="cash">Cash</option>
                  </CFormSelect>
                </CCol>
                <CCol sm={6}>
                  <CFormLabel>Discount (KES)</CFormLabel>
                  <CFormInput type="number" min="0" value={discount} onChange={(e) => setDiscount(e.target.value)} disabled={!!pendingSale} />
                </CCol>
              </CRow>

              {paymentMethod === 'mpesa' && (
                <div>
                  <CFormLabel>Customer M-Pesa Phone Number</CFormLabel>
                  <CFormInput
                    placeholder="0712345678 or 254712345678"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>
              )}

              <div className="border-top pt-3">
                <div className="d-flex justify-content-between">
                  <span>Subtotal</span>
                  <span>KES {subtotal.toFixed(2)}</span>
                </div>
                <div className="d-flex justify-content-between fs-5 fw-bold mt-1">
                  <span>Total Payable</span>
                  <span>KES {total.toFixed(2)}</span>
                </div>
              </div>

              {paymentTx && paymentTx.status === 'pending' && (
                <CAlert color="info" className="mb-0 d-flex justify-content-between align-items-center">
                  <div className="d-flex align-items-center gap-2">
                    <CSpinner size="sm" />
                    <span>Waiting for M-Pesa PIN confirmation...</span>
                  </div>
                  <CButton size="sm" color="info" variant="outline" onClick={() => checkPaymentStatus(paymentTx.id, pendingSale?.id)}>
                    Verify Now
                  </CButton>
                </CAlert>
              )}

              <CButton
                color="success"
                size="lg"
                disabled={!cart.length || submitting}
                onClick={completeSale}
              >
                {submitting
                  ? 'Processing...'
                  : pendingSale
                    ? 'Retry M-Pesa STK Push'
                    : paymentMethod === 'mpesa'
                      ? 'Send M-Pesa STK Push'
                      : 'Complete Cash Sale'}
              </CButton>
            </CCardBody>
          </CCard>
        </CCol>
      </CRow>

      {/* Quick Customer Registration Modal */}
      <CModal visible={custModalOpen} onClose={() => setCustModalOpen(false)}>
        <CModalHeader><CModalTitle>Register Customer</CModalTitle></CModalHeader>
        <CForm onSubmit={handleQuickCustomer}>
          <CModalBody className="d-flex flex-column gap-3">
            <div>
              <CFormLabel>Full Name</CFormLabel>
              <CFormInput required value={newCustomer.name} onChange={(e) => setNewCustomer({ ...newCustomer, name: e.target.value })} />
            </div>
            <div>
              <CFormLabel>Phone Number</CFormLabel>
              <CFormInput required value={newCustomer.phone} onChange={(e) => setNewCustomer({ ...newCustomer, phone: e.target.value })} />
            </div>
            <div>
              <CFormLabel>Email (optional)</CFormLabel>
              <CFormInput type="email" value={newCustomer.email} onChange={(e) => setNewCustomer({ ...newCustomer, email: e.target.value })} />
            </div>
          </CModalBody>
          <CModalFooter>
            <CButton color="secondary" variant="outline" onClick={() => setCustModalOpen(false)}>Cancel</CButton>
            <CButton color="primary" type="submit">Save Customer</CButton>
          </CModalFooter>
        </CForm>
      </CModal>

      <ReceiptModal sale={receiptSale} visible={!!receiptSale} onClose={() => setReceiptSale(null)} />
    </>
  )
}

export default PointOfSale
