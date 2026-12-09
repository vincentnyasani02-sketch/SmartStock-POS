import { useState } from 'react'
import { useSelector } from 'react-redux'
import {
  CAlert,
  CButton,
  CFormInput,
  CModal,
  CModalBody,
  CModalFooter,
  CModalHeader,
  CModalTitle,
  CTable,
  CTableBody,
  CTableDataCell,
  CTableHead,
  CTableHeaderCell,
  CTableRow,
} from '@coreui/react'
import api, { getApiError } from '../services/api'

const ReceiptModal = ({ sale, visible, onClose }) => {
  const store = useSelector((state) => state.storeSettings) || {}
  const [emailTo, setEmailTo] = useState('')
  const [emailStatus, setEmailStatus] = useState('')
  const [emailError, setEmailError] = useState('')
  const [sending, setSending] = useState(false)

  if (!sale) return null

  const handleEmailReceipt = async () => {
    setSending(true)
    setEmailStatus('')
    setEmailError('')
    try {
      const { data } = await api.post(`/sales/${sale.id}/email-receipt/`, {
        email: emailTo || undefined,
      })
      setEmailStatus(data.detail || 'Receipt emailed.')
    } catch (err) {
      setEmailError(getApiError(err))
    } finally {
      setSending(false)
    }
  }

  return (
    <CModal visible={visible} onClose={onClose} size="md">
      <CModalHeader>
        <CModalTitle>Receipt — {sale.receipt_number}</CModalTitle>
      </CModalHeader>
      <CModalBody id="smartstock-printable-receipt">
        <div className="text-center mb-3">
          <h4 className="fw-bold mb-0">{store.business_name || 'SmartStock POS'}</h4>
          <div className="small text-body-secondary">{store.tagline || 'Smart Business. Smarter Inventory.'}</div>
          <div className="small text-body-secondary">
            {store.address || 'Nairobi, Kenya'} | {store.phone || '+254 700 000 000'}
          </div>
          {store.kra_pin && <div className="small text-body-secondary">KRA PIN: {store.kra_pin}</div>}
        </div>
        <hr />
        <div className="small mb-3">
          <div className="d-flex justify-content-between">
            <span>Receipt No:</span>
            <strong>{sale.receipt_number}</strong>
          </div>
          <div className="d-flex justify-content-between">
            <span>Date:</span>
            <span>{new Date(sale.created_at).toLocaleString()}</span>
          </div>
          <div className="d-flex justify-content-between">
            <span>Cashier:</span>
            <span>{sale.cashier_name || 'Staff'}</span>
          </div>
          <div className="d-flex justify-content-between">
            <span>Customer:</span>
            <span>{sale.customer_name || 'Walk-in Customer'}</span>
          </div>
          <div className="d-flex justify-content-between">
            <span>Payment Method:</span>
            <span className="text-uppercase">{sale.payment_method}</span>
          </div>
          {sale.mpesa_receipt && (
            <div className="d-flex justify-content-between">
              <span>M-Pesa Receipt:</span>
              <strong>{sale.mpesa_receipt}</strong>
            </div>
          )}
        </div>
        <CTable small bordered>
          <CTableHead>
            <CTableRow>
              <CTableHeaderCell>Item</CTableHeaderCell>
              <CTableHeaderCell className="text-end">Qty</CTableHeaderCell>
              <CTableHeaderCell className="text-end">Price</CTableHeaderCell>
              <CTableHeaderCell className="text-end">Total</CTableHeaderCell>
            </CTableRow>
          </CTableHead>
          <CTableBody>
            {(sale.items || []).map((item) => (
              <CTableRow key={item.id}>
                <CTableDataCell>{item.product_name}</CTableDataCell>
                <CTableDataCell className="text-end">{item.quantity}</CTableDataCell>
                <CTableDataCell className="text-end">{Number(item.unit_price).toFixed(2)}</CTableDataCell>
                <CTableDataCell className="text-end">{Number(item.line_total).toFixed(2)}</CTableDataCell>
              </CTableRow>
            ))}
          </CTableBody>
        </CTable>
        <div className="d-flex justify-content-between mt-2">
          <span>Subtotal</span>
          <span>KES {Number(sale.subtotal).toFixed(2)}</span>
        </div>
        {Number(sale.discount) > 0 && (
          <div className="d-flex justify-content-between">
            <span>Discount</span>
            <span>- KES {Number(sale.discount).toFixed(2)}</span>
          </div>
        )}
        <div className="d-flex justify-content-between fs-5 fw-bold mt-1 border-top pt-2">
          <span>Total Paid</span>
          <span>KES {Number(sale.total).toFixed(2)}</span>
        </div>
        <div className="text-center mt-3 pt-2 border-top">
          <img
            src={`https://api.qrserver.com/v1/create-qr-code/?size=96x96&data=${encodeURIComponent(
              `${window.location.origin}/#/verify/${sale.receipt_number}`,
            )}`}
            alt={`QR verification for ${sale.receipt_number}`}
            width={96}
            height={96}
            className="bg-white p-1 rounded"
          />
          <div className="small text-body-secondary mt-1">
            Verify: <code>{sale.receipt_number}</code>
          </div>
        </div>
        <div className="text-center small text-body-secondary mt-2">
          {store.receipt_footer || 'Thank you for shopping with us!'}
        </div>
        {emailStatus && <CAlert color="success" className="mt-2 mb-0 py-2 small">{emailStatus}</CAlert>}
        {emailError && <CAlert color="danger" className="mt-2 mb-0 py-2 small">{emailError}</CAlert>}
      </CModalBody>
      <CModalFooter className="d-flex flex-wrap justify-content-between gap-2">
        <div className="d-flex gap-1">
          <CFormInput
            size="sm"
            type="email"
            placeholder="Email receipt to..."
            value={emailTo}
            onChange={(e) => setEmailTo(e.target.value)}
            style={{ maxWidth: 190 }}
          />
          <CButton size="sm" color="info" variant="outline" onClick={handleEmailReceipt} disabled={sending}>
            {sending ? 'Sending...' : 'Email'}
          </CButton>
        </div>
        <div className="d-flex gap-2">
          <CButton color="secondary" variant="outline" onClick={onClose}>
            Close
          </CButton>
          <CButton color="primary" onClick={() => window.print()}>
            Print Receipt
          </CButton>
        </div>
      </CModalFooter>
    </CModal>
  )
}

export default ReceiptModal
