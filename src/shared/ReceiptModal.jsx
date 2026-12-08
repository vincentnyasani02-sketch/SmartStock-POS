import { useSelector } from 'react-redux'
import {
  CButton,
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

const ReceiptModal = ({ sale, visible, onClose }) => {
  const store = useSelector((state) => state.storeSettings) || {}

  if (!sale) return null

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
        <div className="text-center small text-body-secondary mt-3">
          {store.receipt_footer || 'Thank you for shopping with us!'}
        </div>
      </CModalBody>
      <CModalFooter>
        <CButton color="secondary" variant="outline" onClick={onClose}>
          Close
        </CButton>
        <CButton color="primary" onClick={() => window.print()}>
          Print Receipt
        </CButton>
      </CModalFooter>
    </CModal>
  )
}

export default ReceiptModal
