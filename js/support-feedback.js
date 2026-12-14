export function setupSupportFeedbackForm(supabase) {
  const form = document.querySelector('[data-support-form]');
  if (!form) return;
  const topicSelect = form.elements.topic;
  const customTopic = form.elements.customTopic;
  const customTopicField = form.querySelector('[data-custom-topic-field]');
  const syncCustomTopic = () => {
    const other = topicSelect.value === 'Other';
    customTopicField.hidden = !other;
    customTopic.required = other;
    if (!other) customTopic.value = '';
  };
  topicSelect.addEventListener('change', syncCustomTopic);
  syncCustomTopic();
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const feedback = form.querySelector('.form-feedback');
    const topic = (topicSelect.value === 'Other' ? customTopic.value : topicSelect.value).trim();
    if (!topic || topic.length > 120 || topic.toLowerCase() === 'other' || /[\x00-\x1f\x7f]/.test(topic)) {
      feedback.textContent = 'Enter a valid topic of up to 120 characters.';
      feedback.classList.add('visible');
      return;
    }
    const button = form.querySelector('[type="submit"]');
    button.disabled = true;
    feedback.textContent = 'Sending your enquiry…';
    feedback.classList.add('visible');
    const { error } = await supabase.rpc('submit_support_enquiry', {
      p_topic: topic,
      p_message: form.elements.message.value.trim(),
    });
    button.disabled = false;
    if (error) {
      console.warn('Support enquiry submission failed:', error);
      feedback.textContent = 'Your enquiry could not be sent. Please try again.';
      return;
    }
    feedback.textContent = 'Your enquiry has been sent. You can check for Furgo’s reply in the Help Centre.';
    form.reset();
    syncCustomTopic();
  });
}
