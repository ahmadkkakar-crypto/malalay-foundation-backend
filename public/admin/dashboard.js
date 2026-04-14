// Check authentication
async function checkAuth() {
    try {
        const response = await fetch('/api/admin/check-auth');
        const data = await response.json();
        
        if (!data.authenticated) {
            window.location.href = '/admin';
        } else {
            document.getElementById('adminUsername').textContent = data.username;
            loadDashboard();
        }
    } catch (error) {
        console.error('Auth check failed:', error);
        window.location.href = '/admin';
    }
}

// Load dashboard data
async function loadDashboard() {
    await loadStats();
    await loadRecentDonations();
    await loadGallery();
    await loadEvents();
    await loadPrograms();
    await loadDonations();
    await loadSettings();
}

// Load statistics
async function loadStats() {
    try {
        const response = await fetch('/api/admin/donation-stats');
        const stats = await response.json();
        
        const statsGrid = document.getElementById('statsGrid');
        statsGrid.innerHTML = `
            <div class="stat-card">
                <h3>Total Donations</h3>
                <div class="stat-value">$${stats.total ? stats.total.toLocaleString() : '0'}</div>
            </div>
            <div class="stat-card">
                <h3>Number of Donations</h3>
                <div class="stat-value">${stats.count || 0}</div>
            </div>
            <div class="stat-card">
                <h3>Gallery Images</h3>
                <div class="stat-value" id="galleryCount">-</div>
            </div>
            <div class="stat-card">
                <h3>Active Events</h3>
                <div class="stat-value" id="eventsCount">-</div>
            </div>
        `;
    } catch (error) {
        console.error('Error loading stats:', error);
    }
}

// Load recent donations
async function loadRecentDonations() {
    try {
        const response = await fetch('/api/admin/donations');
        const donations = await response.json();
        
        const recentDonationsDiv = document.getElementById('recentDonations');
        if (donations.length > 0) {
            recentDonationsDiv.innerHTML = `
                <h2>Recent Donations</h2>
                <div class="donations-table-container">
                    <table class="donations-table">
                        <thead>
                            <tr><th>Date</th><th>Donor</th><th>Amount</th><th>Program</th></tr>
                        </thead>
                        <tbody>
                            ${donations.slice(0, 5).map(d => `
                                <tr>
                                    <td>${new Date(d.created_at).toLocaleDateString()}</td>
                                    <td>${d.donor_name || 'Anonymous'}</td>
                                    <td>$${d.amount}</td>
                                    <td>${d.program || 'General'}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            `;
        } else {
            recentDonationsDiv.innerHTML = '<p>No donations yet.</p>';
        }
    } catch (error) {
        console.error('Error loading recent donations:', error);
    }
}

// Load gallery images
async function loadGallery(category = 'all') {
    try {
        const url = category === 'all' ? '/api/gallery' : `/api/gallery?category=${category}`;
        const response = await fetch(url);
        const images = await response.json();
        
        const galleryGrid = document.getElementById('galleryGrid');
        if (images.length > 0) {
            galleryGrid.innerHTML = images.map(img => `
                <div class="gallery-item">
                    <img src="/${img.filepath}" alt="${img.caption}">
                    <div class="gallery-item-info">
                        <div class="gallery-item-caption">${img.caption || 'No caption'}</div>
                        <div class="gallery-item-actions">
                            <button class="btn-edit" onclick="editGalleryItem(${img.id})">Edit</button>
                            <button class="btn-delete" onclick="deleteGalleryItem(${img.id})">Delete</button>
                        </div>
                    </div>
                </div>
            `).join('');
        } else {
            galleryGrid.innerHTML = '<p>No images found. Upload some images to get started.</p>';
        }
        
        // Update gallery count
        document.getElementById('galleryCount') && (document.getElementById('galleryCount').textContent = images.length);
    } catch (error) {
        console.error('Error loading gallery:', error);
    }
}

// Delete gallery item
async function deleteGalleryItem(id) {
    if (confirm('Are you sure you want to delete this image?')) {
        try {
            const response = await fetch(`/api/admin/gallery/${id}`, {
                method: 'DELETE'
            });
            
            if (response.ok) {
                alert('Image deleted successfully');
                loadGallery();
            } else {
                alert('Failed to delete image');
            }
        } catch (error) {
            console.error('Error deleting image:', error);
            alert('Error deleting image');
        }
    }
}

// Edit gallery item
function editGalleryItem(id) {
    const newCaption = prompt('Enter new caption:');
    if (newCaption !== null) {
        fetch(`/api/admin/gallery/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ caption: newCaption, category: 'livestock' })
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                alert('Caption updated successfully');
                loadGallery();
            } else {
                alert('Failed to update caption');
            }
        })
        .catch(error => console.error('Error updating caption:', error));
    }
}

// Load events
async function loadEvents() {
    try {
        const response = await fetch('/api/admin/events');
        const events = await response.json();
        
        const eventsList = document.getElementById('eventsList');
        if (events.length > 0) {
            eventsList.innerHTML = events.map(event => `
                <div class="event-card">
                    <div class="event-info">
                        <h3>${event.title}</h3>
                        <p>${event.description || 'No description'}</p>
                        <small>Order: ${event.display_order} | Active: ${event.is_active ? 'Yes' : 'No'}</small>
                    </div>
                    <div class="event-actions">
                        <button class="btn-edit" onclick="editEvent(${event.id})">Edit</button>
                        <button class="btn-delete" onclick="deleteEvent(${event.id})">Delete</button>
                    </div>
                </div>
            `).join('');
        } else {
            eventsList.innerHTML = '<p>No events found. Create your first event!</p>';
        }
        
        document.getElementById('eventsCount') && (document.getElementById('eventsCount').textContent = events.filter(e => e.is_active).length);
    } catch (error) {
        console.error('Error loading events:', error);
    }
}

// Open event modal
function openEventModal(event = null) {
    const modal = document.getElementById('eventModal');
    const form = document.getElementById('eventForm');
    const title = document.getElementById('eventModalTitle');
    
    if (event) {
        title.textContent = 'Edit Event';
        document.getElementById('eventId').value = event.id;
        document.getElementById('eventTitle').value = event.title;
        document.getElementById('eventDescription').value = event.description || '';
        document.getElementById('eventLink').value = event.link || '';
        document.getElementById('eventOrder').value = event.display_order || 0;
        document.getElementById('eventActive').value = event.is_active;
    } else {
        title.textContent = 'Add New Event';
        form.reset();
        document.getElementById('eventId').value = '';
    }
    
    modal.style.display = 'block';
}

// Close event modal
function closeEventModal() {
    document.getElementById('eventModal').style.display = 'none';
}

// Save event
document.getElementById('eventForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const id = document.getElementById('eventId').value;
    const eventData = {
        title: document.getElementById('eventTitle').value,
        description: document.getElementById('eventDescription').value,
        link: document.getElementById('eventLink').value,
        display_order: parseInt(document.getElementById('eventOrder').value),
        is_active: parseInt(document.getElementById('eventActive').value)
    };
    
    try {
        const url = id ? `/api/admin/events/${id}` : '/api/admin/events';
        const method = id ? 'PUT' : 'POST';
        
        const response = await fetch(url, {
            method: method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(eventData)
        });
        
        if (response.ok) {
            alert(id ? 'Event updated successfully' : 'Event created successfully');
            closeEventModal();
            loadEvents();
        } else {
            alert('Failed to save event');
        }
    } catch (error) {
        console.error('Error saving event:', error);
        alert('Error saving event');
    }
});

// Delete event
async function deleteEvent(id) {
    if (confirm('Are you sure you want to delete this event?')) {
        try {
            const response = await fetch(`/api/admin/events/${id}`, {
                method: 'DELETE'
            });
            
            if (response.ok) {
                alert('Event deleted successfully');
                loadEvents();
            } else {
                alert('Failed to delete event');
            }
        } catch (error) {
            console.error('Error deleting event:', error);
            alert('Error deleting event');
        }
    }
}

// Edit event
async function editEvent(id) {
    try {
        const response = await fetch('/api/admin/events');
        const events = await response.json();
        const event = events.find(e => e.id === id);
        
        if (event) {
            openEventModal(event);
        }
    } catch (error) {
        console.error('Error loading event:', error);
    }
}

// Load programs
async function loadPrograms() {
    try {
        const response = await fetch('/api/admin/programs');
        const programs = await response.json();
        
        const programsList = document.getElementById('programsList');
        programsList.innerHTML = programs.map(program => `
            <div class="program-card">
                <h3>${program.title}</h3>
                <p>${program.description}</p>
                <div class="program-actions">
                    <button class="btn-edit" onclick="editProgram(${program.id})">Edit</button>
                </div>
            </div>
        `).join('');
    } catch (error) {
        console.error('Error loading programs:', error);
    }
}

// Edit program
function editProgram(id) {
    const newTitle = prompt('Enter new program title:');
    const newDescription = prompt('Enter new program description:');
    const newButtonText = prompt('Enter button text:');
    
    if (newTitle && newDescription) {
        fetch(`/api/admin/programs/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                title: newTitle,
                description: newDescription,
                button_text: newButtonText,
                button_link: '#donate',
                display_order: 0,
                is_active: 1
            })
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                alert('Program updated successfully');
                loadPrograms();
            } else {
                alert('Failed to update program');
            }
        })
        .catch(error => console.error('Error updating program:', error));
    }
}

// Load donations
async function loadDonations() {
    try {
        const response = await fetch('/api/admin/donations');
        const donations = await response.json();
        
        const tableBody = document.getElementById('donationsTableBody');
        if (donations.length > 0) {
            tableBody.innerHTML = donations.map(d => `
                <tr>
                    <td>${new Date(d.created_at).toLocaleDateString()}</td>
                    <td>${d.donor_name || 'Anonymous'}</td>
                    <td>${d.donor_email || '-'}</td>
                    <td>$${d.amount}</td>
                    <td>${d.program || 'General'}</td>
                    <td><span class="status-badge">${d.status}</span></td>
                </tr>
            `).join('');
        } else {
            tableBody.innerHTML = '<tr><td colspan="6">No donations recorded yet</td></tr>';
        }
    } catch (error) {
        console.error('Error loading donations:', error);
    }
}

// Load settings
// Load fundraisers
async function loadFundraisers() {
    try {
        const response = await fetch('/api/admin/fundraisers');
        const fundraisers = await response.json();
        
        const container = document.getElementById('fundraisersList');
        if (fundraisers.length > 0) {
            container.innerHTML = fundraisers.map(f => `
                <div class="fundraiser-card">
                    <div class="fundraiser-info">
                        <h3>${f.title}</h3>
                        <p>${f.description.substring(0, 100)}...</p>
                        <div class="fundraiser-stats">
                            <span>Goal: $${f.target_amount.toLocaleString()}</span>
                            <span>Raised: $${(f.raised_amount || 0).toLocaleString()}</span>
                            <span>${Math.round((f.raised_amount || 0) / f.target_amount * 100)}%</span>
                        </div>
                    </div>
                    <div class="fundraiser-actions">
                        <button class="btn-edit" onclick="editFundraiser(${f.id})">Edit</button>
                        <button class="btn-delete" onclick="deleteFundraiser(${f.id})">Delete</button>
                    </div>
                </div>
            `).join('');
        } else {
            container.innerHTML = '<p>No emergency appeals. Create your first appeal!</p>';
        }
    } catch (error) {
        console.error('Error loading fundraisers:', error);
    }
}
async function loadSettings() {
    try {
        const response = await fetch('/api/settings');
        const settings = await response.json();
        
        document.getElementById('hero_title').value = settings.hero_title || '';
        document.getElementById('hero_subtitle').value = settings.hero_subtitle || '';
    } catch (error) {
        console.error('Error loading settings:', error);
    }
}

// Save settings
document.getElementById('settingsForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const settings = {
        hero_title: document.getElementById('hero_title').value,
        hero_subtitle: document.getElementById('hero_subtitle').value
    };
    
    try {
        const response = await fetch('/api/admin/settings', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(settings)
        });
        
        if (response.ok) {
            alert('Settings saved successfully');
        } else {
            alert('Failed to save settings');
        }
    } catch (error) {
        console.error('Error saving settings:', error);
        alert('Error saving settings');
    }
});
// Fundraiser form submit
document.getElementById('fundraiserForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const formData = new FormData();
    const id = document.getElementById('fundraiserId').value;
    
    formData.append('title', document.getElementById('fundraiserTitle').value);
    formData.append('description', document.getElementById('fundraiserDescription').value);
    formData.append('target_amount', document.getElementById('fundraiserTarget').value);
    formData.append('raised_amount', document.getElementById('fundraiserRaised').value);
    formData.append('is_active', document.getElementById('fundraiserActive').value);
    formData.append('end_date', document.getElementById('fundraiserEndDate').value);
    
    const imageFile = document.getElementById('fundraiserImage').files[0];
    if (imageFile) {
        formData.append('image', imageFile);
    }
    
    try {
        const url = id ? `/api/admin/fundraisers/${id}` : '/api/admin/fundraisers';
        const method = id ? 'PUT' : 'POST';
        
        const response = await fetch(url, {
            method: method,
            body: formData
        });
        
        if (response.ok) {
            alert(id ? 'Appeal updated successfully' : 'Appeal created successfully');
            closeFundraiserModal();
            loadFundraisers();
        } else {
            alert('Failed to save appeal');
        }
    } catch (error) {
        console.error('Error saving appeal:', error);
    }
});

// Upload image
document.getElementById('uploadForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const formData = new FormData(e.target);
    
    try {
        const response = await fetch('/api/admin/gallery/upload', {
            method: 'POST',
            body: formData
        });
        
        if (response.ok) {
            alert('Image uploaded successfully');
            closeUploadModal();
            loadGallery();
        } else {
            alert('Failed to upload image');
        }
    } catch (error) {
        console.error('Error uploading image:', error);
        alert('Error uploading image');
    }
});

// Modal functions
// Fundraiser modal functions
function openFundraiserModal(fundraiser = null) {
    const modal = document.getElementById('fundraiserModal');
    if (fundraiser) {
        document.getElementById('fundraiserModalTitle').textContent = 'Edit Emergency Appeal';
        document.getElementById('fundraiserId').value = fundraiser.id;
        document.getElementById('fundraiserTitle').value = fundraiser.title;
        document.getElementById('fundraiserDescription').value = fundraiser.description;
        document.getElementById('fundraiserTarget').value = fundraiser.target_amount;
        document.getElementById('fundraiserRaised').value = fundraiser.raised_amount || 0;
        document.getElementById('fundraiserEndDate').value = fundraiser.end_date || '';
        document.getElementById('fundraiserActive').value = fundraiser.is_active;
    } else {
        document.getElementById('fundraiserModalTitle').textContent = 'Create Emergency Appeal';
        document.getElementById('fundraiserForm').reset();
        document.getElementById('fundraiserId').value = '';
    }
    modal.style.display = 'block';
}

function closeFundraiserModal() {
    document.getElementById('fundraiserModal').style.display = 'none';
}

async function editFundraiser(id) {
    try {
        const response = await fetch('/api/admin/fundraisers');
        const fundraisers = await response.json();
        const fundraiser = fundraisers.find(f => f.id === id);
        if (fundraiser) openFundraiserModal(fundraiser);
    } catch (error) {
        console.error('Error loading fundraiser:', error);
    }
}

async function deleteFundraiser(id) {
    if (confirm('Are you sure you want to delete this appeal?')) {
        try {
            const response = await fetch(`/api/admin/fundraisers/${id}`, { method: 'DELETE' });
            if (response.ok) {
                alert('Appeal deleted successfully');
                loadFundraisers();
            } else {
                alert('Failed to delete appeal');
            }
        } catch (error) {
            console.error('Error deleting appeal:', error);
        }
    }
}
function openUploadModal() {
    document.getElementById('uploadModal').style.display = 'block';
}

function closeUploadModal() {
    document.getElementById('uploadModal').style.display = 'none';
}

// Navigation
document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', (e) => {
        e.preventDefault();
        
        // Update active state
        document.querySelectorAll('.nav-item').forEach(nav => nav.classList.remove('active'));
        item.classList.add('active');
        
        // Show corresponding section
        const section = item.getAttribute('data-section');
        document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
        document.getElementById(`${section}-section`).classList.add('active');
        
        // Load section-specific data
        if (section === 'gallery') loadGallery();
        if (section === 'events') loadEvents();
        if (section === 'programs') loadPrograms();
        if (section === 'donations') loadDonations();
        if (section === 'fundraisers') loadFundraisers();
    });
});

// Gallery filter
document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const filter = btn.getAttribute('data-filter');
        loadGallery(filter);
    });
});

// Logout
document.getElementById('logoutBtn')?.addEventListener('click', async () => {
    try {
        await fetch('/api/admin/logout', { method: 'POST' });
        window.location.href = '/admin';
    } catch (error) {
        console.error('Logout error:', error);
        window.location.href = '/admin';
    }
});

// Mobile menu toggle
document.getElementById('menuToggle')?.addEventListener('click', () => {
    document.querySelector('.sidebar').classList.toggle('active');
});

// Initialize
checkAuth();

// Close modals when clicking outside
window.onclick = function(event) {
    if (event.target.classList.contains('modal')) {
        event.target.style.display = 'none';
    }
}