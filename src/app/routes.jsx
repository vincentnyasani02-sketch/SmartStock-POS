import React from 'react'

const Dashboard = React.lazy(() => import('../features/dashboard/Dashboard'))
const PointOfSale = React.lazy(() => import('../features/pos/PointOfSale'))
const Inventory = React.lazy(() => import('../features/inventory/Inventory'))
const Categories = React.lazy(() => import('../features/inventory/Categories'))
const StockMovements = React.lazy(() => import('../features/inventory/StockMovements'))
const Suppliers = React.lazy(() => import('../features/inventory/Suppliers'))
const Sales = React.lazy(() => import('../features/sales/Sales'))
const Payments = React.lazy(() => import('../features/payments/Payments'))
const Customers = React.lazy(() => import('../features/customers/Customers'))
const Reports = React.lazy(() => import('../features/reports/Reports'))
const Notifications = React.lazy(() => import('../features/notifications/Notifications'))
const Users = React.lazy(() => import('../features/users/Users'))
const Settings = React.lazy(() => import('../features/settings/Settings'))
const Logout = React.lazy(() => import('../features/session/Logout'))

export const routes = [
  { path: '/', exact: true, name: 'Home' },
  { path: '/dashboard', name: 'Dashboard', element: Dashboard },
  { path: '/pos', name: 'Point of Sale', element: PointOfSale },
  { path: '/inventory', name: 'Inventory', element: Inventory },
  { path: '/categories', name: 'Categories', element: Categories },
  { path: '/stock-movements', name: 'Stock Movements', element: StockMovements },
  { path: '/suppliers', name: 'Suppliers & POs', element: Suppliers },
  { path: '/sales', name: 'Sales', element: Sales },
  { path: '/payments', name: 'M-Pesa Payments', element: Payments },
  { path: '/customers', name: 'Customers', element: Customers },
  { path: '/reports', name: 'Reports', element: Reports },
  { path: '/notifications', name: 'Notifications', element: Notifications },
  { path: '/users', name: 'Users', element: Users },
  { path: '/settings', name: 'Settings', element: Settings },
  { path: '/logout', name: 'Logout', element: Logout },
]
