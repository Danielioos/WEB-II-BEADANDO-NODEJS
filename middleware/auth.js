function isLoggedIn(req, res, next) {
  if (req.session.user) return next()
  res.redirect('/login')
}

function isAdmin(req, res, next) {
  if (req.session.user && req.session.user.role === 'admin') return next()
  res.status(403).render('error', {
    title: 'Nincs jogosultság',
    message: 'Ehhez az oldalhoz admin jogosultság szükséges.'
  })
}

module.exports = { isLoggedIn, isAdmin }
