// 1. DATABASE CONNECTION SETUP
// Replace the text inside the quotes with your actual keys from Supabase Settings > API
const SUPABASE_URL = "YOUR_SUPABASE_URL_HERE"; 
const SUPABASE_ANON_KEY = "YOUR_SUPABASE_ANON_KEY_HERE";
const supabase = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let currentUser = null;

// Track login sessions automatically as soon as the webpage loads
window.onload = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
        showDashboard(user);
    }
    fetchAndDisplayListings();
};

// 2. OWNER PORTAL: ACCOUNT REGISTRATION (SIGN UP)
async function signup() {
    const email = document.getElementById('auth-email').value;
    const password = document.getElementById('auth-password').value;
    const errorEl = document.getElementById('auth-error');
    errorEl.innerText = ""; // Clear any previous errors

    if (!email || !password) {
        errorEl.innerText = "Please fill in both email and password fields.";
        return;
    }

    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) {
        errorEl.innerText = error.message;
    } else {
        alert("Registration completed successfully! Welcome to your dashboard.");
        showDashboard(data.user);
    }
}

// 3. OWNER PORTAL: ACCOUNT LOGIN
async function login() {
    const email = document.getElementById('auth-email').value;
    const password = document.getElementById('auth-password').value;
    const errorEl = document.getElementById('auth-error');
    errorEl.innerText = ""; // Clear any previous errors

    if (!email || !password) {
        errorEl.innerText = "Please enter both email and password.";
        return;
    }

    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
        errorEl.innerText = error.message;
    } else {
        showDashboard(data.user);
    }
}

// 4. OWNER PORTAL: LOGOUT CLEARANCE
async function logout() {
    await supabase.auth.signOut();
    document.getElementById('auth-section').style.display = 'block';
    document.getElementById('upload-section').style.display = 'none';
    document.getElementById('logout-btn').style.display = 'none';
    currentUser = null;
    
    // Reset forms when logging out
    document.getElementById('auth-email').value = "";
    document.getElementById('auth-password').value = "";
}

// Switch UI visibility flags to reveal management panels
function showDashboard(user) {
    currentUser = user;
    document.getElementById('auth-section').style.display = 'none';
    document.getElementById('upload-section').style.display = 'block';
    document.getElementById('logout-btn').style.display = 'inline-block';
}

// 5. IMAGE TRANSMISSION ENGINE (Uploader for actual files)
async function uploadImageFile(fileInputId, folderName) {
    const fileInput = document.getElementById(fileInputId);
    if (!fileInput.files || fileInput.files.length === 0) return [];

    let urls = [];
    for (let file of fileInput.files) {
        // Generate a random unique name for each image to prevent overwriting
        const fileExt = file.name.split('.').pop();
        const fileName = `${Date.now()}-${Math.random().toString(36).substring(2)}.${fileExt}`;
        const filePath = `${folderName}/${fileName}`;

        // Upload physical asset file binary to your Supabase Storage Bucket
        const { error: uploadError } = await supabase.storage
            .from('pg-photos')
            .upload(filePath, file);

        if (uploadError) {
            throw new Error(`Failed during raw upload operations for file: ${file.name}`);
        }

        // Generate the live public access link for the uploaded file
        const { data } = supabase.storage.from('pg-photos').getPublicUrl(filePath);
        urls.push(data.publicUrl);
    }
    return urls;
}

// 6. SUBMIT BUTTON ROUTING (Processes data structural parameters and links)
async function handleFormSubmit(event) {
    event.preventDefault();
    const statusEl = document.getElementById('upload-status');
    const submitBtn = document.getElementById('submit-btn');
    
    statusEl.innerText = "Uploading data structures and authentic images to cloud storage...";
    statusEl.style.color = "orange";
    submitBtn.disabled = true;

    try {
        // First step: Upload physical image files to storage buckets
        const ownerPhotoUrls = await uploadImageFile('owner-photo', 'owners');
        const pgPhotoUrls = await uploadImageFile('pg-photos', 'pgs');

        // Capture data string inputs from fields
        const name = document.getElementById('pg-name').value;
        const price = document.getElementById('pg-price').value;
        const location = document.getElementById('pg-location').value;

        // Second step: Insert record reference parameters directly into table columns
        const { error } = await supabase
            .from('listings')
            .insert([
                { 
                    owner_id: currentUser.id, 
                    title: name, 
                    price: price, 
                    location: location,
                    owner_img: ownerPhotoUrls[0],
                    pg_imgs: pgPhotoUrls 
                }
            ]);

        if (error) throw error;

        statusEl.innerText = "✅ Property published live successfully!";
        statusEl.style.color = "green";
        document.getElementById('pg-form').reset();
        
        // Refresh feed displays instantly to render the newly created card entry
        fetchAndDisplayListings();

    } catch (err) {
        statusEl.innerText = `❌ Error: ${err.message}`;
        statusEl.style.color = "red";
    } finally {
        submitBtn.disabled = false;
    }
}

// 7. REAL-TIME PUBLIC DATA STREAMING (Renders cards from your database)
async function fetchAndDisplayListings() {
    const gallery = document.getElementById('listings-gallery');
    
    // Fetch records from database table sorted by newest arrival
    const { data: listings, error } = await supabase
        .from('listings')
        .select('*')
        .order('created_at', { ascending: false });

    if (error || !listings || listings.length === 0) {
        gallery.innerHTML = `
            <div class="empty-state">
                <p>No accommodations listed yet. Landlords can register using the login portal to add rooms live!</p>
            </div>