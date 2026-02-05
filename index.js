const express = require('express');
const cors = require('cors');
const multer = require('multer');
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const app = express();
const port = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.warn("WARNING: SUPABASE_URL or SUPABASE_KEY is missing.");
}

const supabase = createClient(supabaseUrl || '', supabaseKey || '');

const upload = multer({ 
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }
});

app.get('/', (req, res) => {
  res.send('Connected Backend is running!');
});

app.post('/api/events', upload.single('poster'), async (req, res) => {
  try {
    const { 
      clubName, 
      eventName, 
      email, 
      dateTime, 
      location, 
      capacity, 
      description,
      posterOption 
    } = req.body;

    let posterUrl = null;

    if (posterOption === 'upload' && req.file) {
      const file = req.file;
      const fileExt = file.originalname.split('.').pop();
      const fileName = `${Date.now()}_${Math.random().toString(36).substr(2, 9)}.${fileExt}`;
      const filePath = `posters/${fileName}`;

      const { data, error: uploadError } = await supabase.storage
        .from('events-assets')
        .upload(filePath, file.buffer, {
          contentType: file.mimetype,
        });

      if (uploadError) throw new Error("Failed to upload poster: " + uploadError.message);

      const { data: { publicUrl } } = supabase.storage
        .from('events-assets')
        .getPublicUrl(filePath);
      
      posterUrl = publicUrl;
    }

    const { data, error: dbError } = await supabase
      .from('events')
      .insert([
        {
          club_name: clubName,
          event_name: eventName,
          contact_email: email,
          event_time: dateTime,
          location: location,
          capacity: capacity ? parseInt(capacity) : null,
          description: description,
          poster_url: posterUrl,
          poster_option: posterOption,
          status: 'pending'
        }
      ])
      .select();

    if (dbError) throw new Error("Database error: " + dbError.message);

    res.status(201).json({ success: true, data: data[0] });

  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

app.listen(port, () => {
  console.log(`Server running on port ${port}`);
});
