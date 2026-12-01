const studentEmailPattern =
  /^20\d{2}-(?:cs|cse|bba|bbae)(?:-\d+)?@uvas\.edu\.pk$/i

function isAuthorizedStudentEmail(email) {
  return studentEmailPattern.test(email)
}

module.exports = isAuthorizedStudentEmail
