import React from 'react'

const Dashboard = React.lazy(() => import('./views/smartstock/Dashboard'))
const PointOfSale = React.lazy(() => import('./views/smartstock/PointOfSale'))
const Inventory = React.lazy(() => import('./views/smartstock/Inventory'))
const Categories = React.lazy(() => import('./views/smartstock/Categories'))
const Sales = React.lazy(() => import('./views/smartstock/Sales'))
const Payments = React.lazy(() => import('./views/smartstock/Payments'))
const Customers = React.lazy(() => import('./views/smartstock/Customers'))
const Reports = React.lazy(() => import('./views/smartstock/Reports'))
const Users = React.lazy(() => import('./views/smartstock/Users'))
const Settings = React.lazy(() => import('./views/smartstock/Settings'))
const Logout = React.lazy(() => import('./views/smartstock/Logout'))

export const routes = [
  { path: '/', exact: true, name: 'Home' },
  { path: '/dashboard', name: 'Dashboard', element: Dashboard },
  { path: '/pos', name: 'Point of Sale', element: PointOfSale },
  { path: '/inventory', name: 'Inventory', element: Inventory },
  { path: '/categories', name: 'Categories', element: Categories },
  { path: '/sales', name: 'Sales', element: Sales },
  { path: '/payments', name: 'M-Pesa Payments', element: Payments },
  { path: '/customers', name: 'Customers', element: Customers },
  { path: '/reports', name: 'Reports', element: Reports },
  { path: '/users', name: 'Users', element: Users },
  { path: '/settings', name: 'Settings', element: Settings },
  { path: '/logout', name: 'Logout', element: Logout },
]
