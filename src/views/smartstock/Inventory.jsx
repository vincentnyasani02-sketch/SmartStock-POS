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
  CFormCheck,
  CFormInput,
  CFormLabel,
  CFormSelect,
  CFormTextarea,
  CModal,
  CModalBody,
  CModalFooter,
  CModalHeader,
  CModalTitle,
  CPagination,
  CPaginationItem,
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

const EMPTY_FORM = {
  name: '',
  sku: '',
  barcode: '',
  category: '',
  description: '',
  cost_price: '',
  selling_price: '',
  stock_quantity: 0,
  reorder_level: 5,
}

const Inventory = () => {
  const user = useSelector((state) => state.user)
  const isAdmin = user?.role === 'ADMIN' || user?.is_staff

  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [count, setCount] = useState(0)
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [lowStockOnly, setLowStockOnly] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [modalOpen, setModalOpen] = useState(false)
  const [editingProduct, setEditingProduct] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [saving, setSaving] = useState(false)

  const [detailProduct, setDetailProduct] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)

  const loadProducts = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const params = { page }
      if (search.trim()) params.search = search.trim()
      if (categoryFilter) params.category = categoryFilter
      if (lowStockOnly) params.low_stock = 'true'
      const { data } = await api.get('/inventory/products/', { params })
      const list = Array.isArray(data) ? data : data.results || []
      setProducts(list)
      setCount(data.count ?? list.length)
    } catch (err) {
      setError(getApiError(err))
    } finally {
      setLoading(false)
    }
  }, [page, search, categoryFilter, lowStockOnly])

  useEffect(() => {
    api
      .get('/inventory/categories/')
      .then(({ data }) => setCategories(Array.isArray(data) ? data : data.results || []))
      .catch(() => {})
  }, [])

  useEffect(() => {
    loadProducts()
  }, [loadProducts])

  const openCreate = () => {
    setEditingProduct(null)
    setForm({ ...EMPTY_FORM, category: categories[0]?.id ? String(categories[0].id) : '' })
    setModalOpen(true)
  }

  const openEdit = (product) => {
    setEditingProduct(product)
    setForm({
      name: product.name || '',
      sku: product.sku || '',
      barcode: product.barcode || '',
      category: product.category ? String(product.category) : '',
      description: product.description || '',
      cost_price: product.cost_price ?? '',
      selling_price: product.selling_price ?? '',
      stock_quantity: product.stock_quantity ?? 0,
      reorder_level: product.reorder_level ?? 5,
    })
    setModalOpen(true)
  }

  const handleSave = async (e) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const payload = {
        ...form,
        category: Number(form.category),
        stock_quantity: Number(form.stock_quantity),
        reorder_level: Number(form.reorder_level),
      }
      if (editingProduct) {
        await api.put(`/inventory/products/${editingProduct.id}/`, payload)
        setNotice(`Updated "${form.name}".`)
      } else {
        await api.post('/inventory/products/', payload)
        setNotice(`Added "${form.name}" to inventory.`)
      }
      setModalOpen(false)
      loadProducts()
    } catch (err) {
      setError(getApiError(err))
    } finally {
      setSaving(false)
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    try {
      await api.delete(`/inventory/products/${deleteTarget.id}/`)
      setNotice(`Removed "${deleteTarget.name}".`)
      setDeleteTarget(null)
      loadProducts()
    } catch (err) {
      setError(getApiError(err))
      setDeleteTarget(null)
    }
  }

  const totalPages = Math.max(1, Math.ceil(count / 25))

  return (
    <>
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-2">
        <h2 className="mb-0">Inventory</h2>
        {isAdmin && (
          <CButton color="primary" onClick={openCreate}>
            + Add Product
          </CButton>
        )}
      </div>

      {error && <CAlert color="danger" dismissible onClose={() => setError('')}>{error}</CAlert>}
      {notice && <CAlert color="success" dismissible onClose={() => setNotice('')}>{notice}</CAlert>}

      <CCard className="mb-4">
        <CCardBody>
          <CRow className="g-3 align-items-center">
            <CCol md={5}>
              <CFormInput
                placeholder="Search by product name, SKU, or barcode..."
                value={search}
                onChange={(e) => {
                  setPage(1)
                  setSearch(e.target.value)
                }}
              />
            </CCol>
            <CCol md={4}>
              <CFormSelect
                value={categoryFilter}
                onChange={(e) => {
                  setPage(1)
                  setCategoryFilter(e.target.value)
                }}
              >
                <option value="">All categories</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </CFormSelect>
            </CCol>
            <CCol md={3}>
              <CFormCheck
                id="lowStockFilter"
                label="Low stock only"
                checked={lowStockOnly}
                onChange={(e) => {
                  setPage(1)
                  setLowStockOnly(e.target.checked)
                }}
              />
            </CCol>
          </CRow>
        </CCardBody>
      </CCard>

      <CCard>
        <CCardHeader className="fw-semibold d-flex justify-content-between">
          <span>Products ({count})</span>
        </CCardHeader>
        <CCardBody>
          {loading ? (
            <div className="text-center py-4">
              <CSpinner color="primary" />
            </div>
          ) : (
            <>
              <CTable hover responsive align="middle">
                <CTableHead>
                  <CTableRow>
                    <CTableHeaderCell>Product</CTableHeaderCell>
                    <CTableHeaderCell>SKU</CTableHeaderCell>
                    <CTableHeaderCell>Category</CTableHeaderCell>
                    <CTableHeaderCell>Buying (KES)</CTableHeaderCell>
                    <CTableHeaderCell>Selling (KES)</CTableHeaderCell>
                    <CTableHeaderCell>Stock</CTableHeaderCell>
                    <CTableHeaderCell>Status</CTableHeaderCell>
                    <CTableHeaderCell className="text-end">Actions</CTableHeaderCell>
                  </CTableRow>
                </CTableHead>
                <CTableBody>
                  {products.map((product) => {
                    const qty = Number(product.stock_quantity ?? 0)
                    const isLow = qty > 0 && qty <= Number(product.reorder_level ?? 5)
                    return (
                      <CTableRow key={product.id}>
                        <CTableDataCell className="fw-semibold">{product.name}</CTableDataCell>
                        <CTableDataCell>{product.sku}</CTableDataCell>
                        <CTableDataCell>{product.category_name || '—'}</CTableDataCell>
                        <CTableDataCell>{Number(product.cost_price).toFixed(2)}</CTableDataCell>
                        <CTableDataCell>{Number(product.selling_price).toFixed(2)}</CTableDataCell>
                        <CTableDataCell>{qty}</CTableDataCell>
                        <CTableDataCell>
                          <CBadge color={qty === 0 ? 'danger' : isLow ? 'warning' : 'success'}>
                            {qty === 0 ? 'Out of stock' : isLow ? 'Low stock' : 'In stock'}
                          </CBadge>
                        </CTableDataCell>
                        <CTableDataCell className="text-end">
                          <div className="d-inline-flex gap-1">
                            <CButton size="sm" color="info" variant="outline" onClick={() => setDetailProduct(product)}>
                              View
                            </CButton>
                            {isAdmin && (
                              <>
                                <CButton size="sm" color="primary" variant="outline" onClick={() => openEdit(product)}>
                                  Edit
                                </CButton>
                                <CButton size="sm" color="danger" variant="outline" onClick={() => setDeleteTarget(product)}>
                                  Delete
                                </CButton>
                              </>
                            )}
                          </div>
                        </CTableDataCell>
                      </CTableRow>
                    )
                  })}
                  {!products.length && (
                    <CTableRow>
                      <CTableDataCell colSpan={8} className="text-center py-4 text-body-secondary">
                        No inventory records found.
                      </CTableDataCell>
                    </CTableRow>
                  )}
                </CTableBody>
              </CTable>

              {totalPages > 1 && (
                <CPagination className="justify-content-end mb-0">
                  <CPaginationItem disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                    Previous
                  </CPaginationItem>
                  <CPaginationItem active>{page} / {totalPages}</CPaginationItem>
                  <CPaginationItem disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                    Next
                  </CPaginationItem>
                </CPagination>
              )}
            </>
          )}
        </CCardBody>
      </CCard>

      {/* Add / Edit Modal */}
      <CModal visible={modalOpen} onClose={() => setModalOpen(false)} size="lg">
        <CModalHeader>
          <CModalTitle>{editingProduct ? 'Edit Product' : 'Add Product'}</CModalTitle>
        </CModalHeader>
        <CForm onSubmit={handleSave}>
          <CModalBody>
            <CRow className="g-3">
              <CCol md={6}>
                <CFormLabel>Product Name</CFormLabel>
                <CFormInput required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </CCol>
              <CCol md={3}>
                <CFormLabel>SKU</CFormLabel>
                <CFormInput required value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} />
              </CCol>
              <CCol md={3}>
                <CFormLabel>Barcode</CFormLabel>
                <CFormInput value={form.barcode} onChange={(e) => setForm({ ...form, barcode: e.target.value })} />
              </CCol>
              <CCol md={6}>
                <CFormLabel>Category</CFormLabel>
                <CFormSelect required value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                  <option value="">Select category</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </CFormSelect>
              </CCol>
              <CCol md={3}>
                <CFormLabel>Buying Price (KES)</CFormLabel>
                <CFormInput type="number" step="0.01" min="0" required value={form.cost_price} onChange={(e) => setForm({ ...form, cost_price: e.target.value })} />
              </CCol>
              <CCol md={3}>
                <CFormLabel>Selling Price (KES)</CFormLabel>
                <CFormInput type="number" step="0.01" min="0" required value={form.selling_price} onChange={(e) => setForm({ ...form, selling_price: e.target.value })} />
              </CCol>
              <CCol md={6}>
                <CFormLabel>Available Quantity</CFormLabel>
                <CFormInput type="number" min="0" required value={form.stock_quantity} onChange={(e) => setForm({ ...form, stock_quantity: e.target.value })} />
              </CCol>
              <CCol md={6}>
                <CFormLabel>Minimum Stock Level</CFormLabel>
                <CFormInput type="number" min="0" required value={form.reorder_level} onChange={(e) => setForm({ ...form, reorder_level: e.target.value })} />
              </CCol>
              <CCol xs={12}>
                <CFormLabel>Description</CFormLabel>
                <CFormTextarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </CCol>
            </CRow>
          </CModalBody>
          <CModalFooter>
            <CButton color="secondary" variant="outline" onClick={() => setModalOpen(false)}>Cancel</CButton>
            <CButton color="primary" type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save Product'}</CButton>
          </CModalFooter>
        </CForm>
      </CModal>

      {/* Details Modal */}
      <CModal visible={!!detailProduct} onClose={() => setDetailProduct(null)}>
        <CModalHeader><CModalTitle>{detailProduct?.name}</CModalTitle></CModalHeader>
        <CModalBody>
          {detailProduct && (
            <dl className="row mb-0">
              <dt className="col-sm-5">SKU</dt><dd className="col-sm-7">{detailProduct.sku}</dd>
              <dt className="col-sm-5">Barcode</dt><dd className="col-sm-7">{detailProduct.barcode || '—'}</dd>
              <dt className="col-sm-5">Category</dt><dd className="col-sm-7">{detailProduct.category_name || '—'}</dd>
              <dt className="col-sm-5">Buying Price</dt><dd className="col-sm-7">KES {Number(detailProduct.cost_price).toFixed(2)}</dd>
              <dt className="col-sm-5">Selling Price</dt><dd className="col-sm-7">KES {Number(detailProduct.selling_price).toFixed(2)}</dd>
              <dt className="col-sm-5">Available Stock</dt><dd className="col-sm-7">{detailProduct.stock_quantity}</dd>
              <dt className="col-sm-5">Min Stock Level</dt><dd className="col-sm-7">{detailProduct.reorder_level}</dd>
              <dt className="col-sm-5">Description</dt><dd className="col-sm-7">{detailProduct.description || '—'}</dd>
              <dt className="col-sm-5">Date Added</dt><dd className="col-sm-7">{new Date(detailProduct.created_at).toLocaleString()}</dd>
            </dl>
          )}
        </CModalBody>
      </CModal>

      {/* Delete Confirmation Modal */}
      <CModal visible={!!deleteTarget} onClose={() => setDeleteTarget(null)}>
        <CModalHeader><CModalTitle>Confirm Delete</CModalTitle></CModalHeader>
        <CModalBody>
          Are you sure you want to delete <strong>{deleteTarget?.name}</strong> ({deleteTarget?.sku})?
        </CModalBody>
        <CModalFooter>
          <CButton color="secondary" variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</CButton>
          <CButton color="danger" onClick={confirmDelete}>Delete</CButton>
        </CModalFooter>
      </CModal>
    </>
  )
}

export default Inventory
