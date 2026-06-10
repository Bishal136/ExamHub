const bcrypt = require('bcryptjs');

async function hashPassword() {
  const password = '12345678';
  const salt = await bcrypt.genSalt(12);
  const hashedPassword = await bcrypt.hash(password, salt);
  
  console.log('Original Password:', password);
  console.log('Hashed Password:', hashedPassword);
  
  // Verify it works
  const isMatch = await bcrypt.compare(password, hashedPassword);
  console.log('Verification:', isMatch);
}

hashPassword();