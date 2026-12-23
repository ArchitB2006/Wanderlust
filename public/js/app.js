document.addEventListener("DOMContentLoaded", () => {
    // 1. Bootstrap form validation
    document.querySelectorAll(".needs-validation").forEach((form) => {
        form.addEventListener("submit", (event) => {
            if (!form.checkValidity()) {
                event.preventDefault();
                event.stopPropagation();
            }
            form.classList.add("was-validated");
        }, false);
    });

    // 2. Tax / service fee toggle on listings index
    const taxToggle = document.querySelector("#tax-toggle-switch");
    if (taxToggle) {
        taxToggle.addEventListener("change", () => {
            const includeFee = taxToggle.checked;
            document.querySelectorAll(".listing-card__price[data-base-price]").forEach((el) => {
                const base = Number(el.dataset.basePrice || 0);
                const displayed = includeFee ? Math.round(base * 1.12) : base;
                el.textContent = `₹${displayed.toLocaleString("en-IN")}`;
            });
            document.querySelectorAll(".listing-card__fee-tag").forEach((tag) => {
                tag.classList.toggle("d-none", !includeFee);
            });
        });
    }

    // 3. Wishlist heart toggle
    document.querySelectorAll("[data-listing-id]").forEach((btn) => {
        btn.addEventListener("click", async (event) => {
            event.preventDefault();
            event.stopPropagation();

            const listingId = btn.dataset.listingId;
            if (!listingId) return;

            try {
                const response = await fetch(`/wishlist/${listingId}`, {
                    method: "POST",
                    headers: {
                        "Accept": "application/json"
                    }
                });

                if (response.status === 401) {
                    window.location.href = "/login";
                    return;
                }

                if (!response.ok) return;
                const data = await response.json();

                // Update all matching buttons on the page for this listing
                document.querySelectorAll(`[data-listing-id="${listingId}"]`).forEach((target) => {
                    target.classList.toggle("is-saved", data.wishlisted);
                    const icon = target.querySelector("i.fa-heart");
                    if (icon) {
                        icon.classList.toggle("fa-solid", data.wishlisted);
                        icon.classList.toggle("fa-regular", !data.wishlisted);
                    }
                    const label = target.querySelector("span");
                    if (label) {
                        label.textContent = data.wishlisted ? "Saved" : "Save";
                    }
                });
            } catch (err) {
                console.error("Wishlist toggle failed:", err);
            }
        });
    });

    // 4. Booking live price calculation
    const bookingCard = document.querySelector(".booking-card[data-price-per-night]");
    const checkInInput = document.querySelector("#checkIn");
    const checkOutInput = document.querySelector("#checkOut");
    const breakdownBox = document.querySelector("#booking-breakdown");
    const nightsLabel = document.querySelector("#breakdown-nights-label");
    const subtotalEl = document.querySelector("#breakdown-subtotal");
    const feeEl = document.querySelector("#breakdown-fee");
    const totalEl = document.querySelector("#breakdown-total");
    const dateErrorEl = document.querySelector("#booking-date-error");
    const reserveBtn = document.querySelector("#reserve-btn");

    if (bookingCard && checkInInput && checkOutInput) {
        const pricePerNight = Number(bookingCard.dataset.pricePerNight || 0);
        const MS_PER_DAY = 1000 * 60 * 60 * 24;

        const updateBookingSummary = () => {
            if (checkInInput.value) {
                const nextDay = new Date(checkInInput.value);
                nextDay.setUTCDate(nextDay.getUTCDate() + 1);
                checkOutInput.min = nextDay.toISOString().split("T")[0];
            }

            if (!checkInInput.value || !checkOutInput.value) {
                breakdownBox?.classList.add("d-none");
                dateErrorEl?.classList.add("d-none");
                return;
            }

            const start = new Date(checkInInput.value);
            const end = new Date(checkOutInput.value);
            const nights = Math.round((end - start) / MS_PER_DAY);

            if (nights < 1 || Number.isNaN(nights)) {
                breakdownBox?.classList.add("d-none");
                if (dateErrorEl) {
                    dateErrorEl.textContent = "Check-out must be at least 1 night after check-in.";
                    dateErrorEl.classList.remove("d-none");
                }
                if (reserveBtn) reserveBtn.disabled = true;
                return;
            }

            if (dateErrorEl) dateErrorEl.classList.add("d-none");
            if (reserveBtn) reserveBtn.disabled = false;

            const subtotal = pricePerNight * nights;
            const fee = Math.round(subtotal * 0.12);
            const total = subtotal + fee;

            if (nightsLabel) {
                nightsLabel.textContent = `₹${pricePerNight.toLocaleString("en-IN")} × ${nights} night${nights > 1 ? "s" : ""}`;
            }
            if (subtotalEl) subtotalEl.textContent = `₹${subtotal.toLocaleString("en-IN")}`;
            if (feeEl) feeEl.textContent = `₹${fee.toLocaleString("en-IN")}`;
            if (totalEl) totalEl.textContent = `₹${total.toLocaleString("en-IN")}`;
            breakdownBox?.classList.remove("d-none");
        };

        checkInInput.addEventListener("change", updateBookingSummary);
        checkOutInput.addEventListener("change", updateBookingSummary);
    }

    // 5. Image URL live preview on listing forms
    document.querySelectorAll("[data-image-preview]").forEach((input) => {
        const previewId = input.dataset.imagePreview;
        const previewImg = document.getElementById(previewId);
        if (!previewImg) return;

        input.addEventListener("input", () => {
            const url = input.value.trim();
            if (url && /^https?:\/\//i.test(url)) {
                previewImg.src = url;
                previewImg.classList.remove("d-none");
            } else {
                previewImg.classList.add("d-none");
            }
        });
    });

    // 6. Leaflet interactive map on listing show page
    const mapContainer = document.getElementById("listing-map");
    if (mapContainer && typeof L !== "undefined") {
        const title = mapContainer.dataset.title || "Stay Location";
        const locationText = mapContainer.dataset.location || "";
        const lat = parseFloat(mapContainer.dataset.lat);
        const lng = parseFloat(mapContainer.dataset.lng);

        const renderMap = (coordsLat, coordsLng) => {
            const map = L.map(mapContainer, { scrollWheelZoom: false }).setView([coordsLat, coordsLng], 11);
            L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
                attribution: "&copy; OpenStreetMap contributors"
            }).addTo(map);
            L.marker([coordsLat, coordsLng]).addTo(map)
                .bindPopup(`<strong>${title}</strong><br>${locationText}`)
                .openPopup();
        };

        if (!Number.isNaN(lat) && !Number.isNaN(lng)) {
            renderMap(lat, lng);
        } else if (locationText) {
            fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(locationText)}`)
                .then((res) => res.json())
                .then((results) => {
                    if (Array.isArray(results) && results.length > 0) {
                        renderMap(parseFloat(results[0].lat), parseFloat(results[0].lon));
                    } else {
                        mapContainer.innerHTML = `<div class="map-fallback"><i class="fa-solid fa-map-location-dot"></i><span>Approximate location: ${locationText}</span></div>`;
                    }
                })
                .catch(() => {
                    mapContainer.innerHTML = `<div class="map-fallback"><i class="fa-solid fa-map-location-dot"></i><span>Approximate location: ${locationText}</span></div>`;
                });
        }
    }
});
