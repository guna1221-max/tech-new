// POST /api/linkedin/fetch-profile
// Body: { linkedin_access_token: string }
// Returns: Mapped LinkedIn profile data (uses global fetch – Node 18+)
import express from 'express';
const router = express.Router();

router.post('/fetch-profile', async (req, res) => {
  const { linkedin_access_token } = req.body;

  if (!linkedin_access_token) {
    return res.status(400).json({ error: 'Missing LinkedIn access token' });
  }

  try {
    const profileRes = await fetch('https://api.linkedin.com/v2/me', {
      headers: {
        Authorization: `Bearer ${linkedin_access_token}`,
        'cache-control': 'no-cache',
        'X-Restli-Protocol-Version': '2.0.0',
      },
    });

    if (!profileRes.ok) {
      const errText = await profileRes.text();
      const status = profileRes.status;
      const message = status === 401 ? 'LinkedIn token expired or invalid. Get a new access token.' : errText || 'LinkedIn profile fetch failed';
      return res.status(status).json({ error: message, details: errText });
    }

    const profile = await profileRes.json();
    const firstName = profile.localizedFirstName ?? profile.firstName?.localized?.en_US ?? '';
    const lastName = profile.localizedLastName ?? profile.lastName?.localized?.en_US ?? '';
    const headline = profile.localizedHeadline ?? profile.headline?.localized?.en_US ?? profile.headline ?? '';
    const locationStr = typeof profile.location === 'string'
      ? profile.location
      : profile.location?.name ?? profile['localizedLocationName'] ?? '';
    const vanityOrId = profile.vanityName || (profile.id && profile.id.replace(/^urn:li:person:/i, '')) || '';

    const emailRes = await fetch(
      'https://api.linkedin.com/v2/emailAddress?q=members&projection=(elements*(handle~))',
      {
        headers: {
          Authorization: `Bearer ${linkedin_access_token}`,
          'cache-control': 'no-cache',
          'X-Restli-Protocol-Version': '2.0.0',
        },
      }
    );

    let email = '';
    if (emailRes.ok) {
      const emailData = await emailRes.json();
      email = emailData.elements?.[0]?.['handle~']?.emailAddress || '';
    }

    const linkedinUrl = vanityOrId
      ? `https://www.linkedin.com/in/${vanityOrId}`
      : '';

    const data = {
      full_name: `${firstName} ${lastName}`.trim() || 'Unknown',
      bio: headline,
      location: locationStr,
      linkedin_url: linkedinUrl,
      phone: '',
      email,
      profile_id: profile.id || '',
      first_name: firstName,
      last_name: lastName,
      headline,
      roleSpecificData: {},
    };

    return res.json(data);
  } catch (err) {
    console.error('LinkedIn fetch error:', err);
    return res.status(500).json({ error: 'Internal server error fetching LinkedIn profile' });
  }
});

export default router;
