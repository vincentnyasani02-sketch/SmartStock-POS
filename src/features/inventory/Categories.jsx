import { useCallback, useEffect, useState } from 'react'
import { useSelector } from 'react-redux'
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
  CFormTextarea,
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

const Categories = () => {
  const user = useSelector((state) => state.user)
  const isAdmin = user?.role === 'ADMIN' || user?.is_staff

  const [categories, setCategories] = useState([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState({ name: '', description: '' })
  const [deleteTarget, setDeleteTarget] = useState(null)

  const loadCategories = useCallback(async () => {
    setLoading(true)
    try {
      const { data } = await api.get('/inventory/categories/', { params: search ? { search } : {} })
      setCategories(Array.isArray(data) ? data : data.results || [])
    } catch (err) {
      setError(getApiError(err))
    } finally {
      setLoading(false)
    }
  }, [search])

  useEffect(() => {
    loadCategories()
  }, [loadCategories])

  const openModal = (cat = null) => {
    setEditing(cat)
    setForm(cat ? { name: cat.name, description: cat.description || '' } : { name: '', description: '' })
    setModalOpen(true)
  }

  const handleSave = async (e) => {
    e.preventDefault()
    setError('')
    try {
      if (editing) {
        await api.put(`/inventory/categories/${editing.id}/`, form)
        setNotice('Category updated.')
      } else {
        await api.post('/inventory/categories/', form)
        setNotice('Category created.')
      }
      setModalOpen(false)
      loadCategories()
    } catch (err) {
      setError(getApiError(err))
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    try {
      await api.delete(`/inventory/categories/${deleteTarget.id}/`)
      setNotice('Category deleted.')
      setDeleteTarget(null)
      loadCategories()
    } catch (err) {
      setError(getApiError(err))
      setDeleteTarget(null)
    }
  }

  return (
    <>
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h2 className="mb-0">Categories</h2>
        {isAdmin && <CButton color="primary" onClick={() => openModal()}>+ Add Category</CButton>}
      </div>

      {error && <CAlert color="danger" dismissible onClose={() => setError('')}>{error}</CAlert>}
      {notice && <CAlert color="success" dismissible onClose={() => setNotice('')}>{notice}</CAlert>}

      <CCard className="mb-4">
        <CCardBody>
          <CFormInput
            placeholder="Search categories..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ maxWidth: 360 }}
          />
        </CCardBody>
      </CCard>

      <CCard>
        <CCardHeader className="fw-semibold">Product Categories</CCardHeader>
        <CCardBody>
          {loading ? <CSpinner color="primary" /> : (
            <CTable hover responsive align="middle">
              <CTableHead>
                <CTableRow>
                  <CTableHeaderCell>Name</CTableHeaderCell>
                  <CTableHeaderCell>Description</CTableHeaderCell>
                  <CTableHeaderCell>Products</CTableHeaderCell>
                  {isAdmin && <CTableHeaderCell className="text-end">Actions</CTableHeaderCell>}
                </CTableRow>
              </CTableHead>
              <CTableBody>
                {categories.map((cat) => (
                  <CTableRow key={cat.id}>
                    <CTableDataCell className="fw-semibold">{cat.name}</CTableDataCell>
                    <CTableDataCell>{cat.description || '—'}</CTableDataCell>
                    <CTableDataCell><CBadge color="info">{cat.product_count ?? 0}</CBadge></CTableDataCell>
                    {isAdmin && (
                      <CTableDataCell className="text-end">
                        <div className="d-inline-flex gap-1">
                          <CButton size="sm" color="primary" variant="outline" onClick={() => openModal(cat)}>Edit</CButton>
                          <CButton size="sm" color="danger" variant="outline" onClick={() => setDeleteTarget(cat)}>Delete</CButton>
                        </div>
                      </CTableDataCell>
                    )}
                  </CTableRow>
                ))}
                {!categories.length && (
                  <CTableRow><CTableDataCell colSpan={4} className="text-center py-4 text-body-secondary">No categories found.</CTableDataCell></CTableRow>
                )}
              </CTableBody>
            </CTable>
          )}
        </CCardBody>
      </CCard>

      <CModal visible={modalOpen} onClose={() => setModalOpen(false)}>
        <CModalHeader><CModalTitle>{editing ? 'Edit Category' : 'Add Category'}</CModalTitle></CModalHeader>
        <CForm onSubmit={handleSave}>
          <CModalBody className="d-flex flex-column gap-3">
            <div>
              <CFormLabel>Category Name</CFormLabel>
              <CFormInput required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div>
              <CFormLabel>Description</CFormLabel>
              <CFormTextarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
          </CModalBody>
          <CModalFooter>
            <CButton color="secondary" variant="outline" onClick={() => setModalOpen(false)}>Cancel</CButton>
            <CButton color="primary" type="submit">Save</CButton>
          </CModalFooter>
        </CForm>
      </CModal>

      <CModal visible={!!deleteTarget} onClose={() => setDeleteTarget(null)}>
        <CModalHeader><CModalTitle>Delete Category</CModalTitle></CModalHeader>
        <CModalBody>Delete category <strong>{deleteTarget?.name}</strong>?</CModalBody>
        <CModalFooter>
          <CButton color="secondary" variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</CButton>
          <CButton color="danger" onClick={handleDelete}>Delete</CButton>
        </CModalFooter>
      </CModal>
    </>
  )
}

export default Categories
