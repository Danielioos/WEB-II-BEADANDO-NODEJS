const test = require('node:test')
const assert = require('node:assert/strict')
const { isLoggedIn, isAdmin } = require('../middleware/auth')

function createResponse() {
  return {
    statusCode: 200,
    rendered: null,
    redirectTo: null,
    status(code) { this.statusCode = code; return this },
    render(view, data) { this.rendered = { view, data }; return this },
    redirect(path) { this.redirectTo = path; return this }
  }
}

test('a visitor is sent to login for a protected page', () => {
  const response = createResponse()
  let continued = false

  isLoggedIn({ session: {} }, response, () => { continued = true })

  assert.equal(continued, false)
  assert.equal(response.redirectTo, '/login')
})

test('a registered user can open a logged-in page', () => {
  const response = createResponse()
  let continued = false

  isLoggedIn({ session: { user: { role: 'user' } } }, response, () => { continued = true })

  assert.equal(continued, true)
})

test('an admin can open an admin page', () => {
  const response = createResponse()
  let continued = false

  isAdmin({ session: { user: { role: 'admin' } } }, response, () => { continued = true })

  assert.equal(continued, true)
})

test('a non-admin receives a forbidden response for an admin page', () => {
  const response = createResponse()

  isAdmin({ session: { user: { role: 'user' } } }, response, () => {})

  assert.equal(response.statusCode, 403)
  assert.equal(response.rendered.view, 'error')
})
