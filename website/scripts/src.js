function toggleSelection(element, checkboxId) {
            element.classList.toggle('selected');
            const checkbox = document.getElementById(checkboxId);
            checkbox.checked = !checkbox.checked;
            updateCount();
        }

        function updateCount() {
            const selected = document.querySelectorAll('.equipment-item.selected').length;
            document.getElementById('count').textContent = selected;
        }