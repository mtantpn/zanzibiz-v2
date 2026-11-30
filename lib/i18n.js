/**
 * ZanziBiz i18n - Complete Translation System
 * Supports: English (en) and Swahili (sw)
 */

const translations = {
  en: {
    // Navigation
    nav: {
      home: "Home",
      categories: "Categories",
      listings: "Business directory",
      directory: "Directory",
      about: "About",
      usefulInfo: "Travel guide",
      signIn: "Sign in",
      signUp: "Sign up",
      listYourBusiness: "List your business",
      dashboard: "Dashboard",
      myProfile: "My profile",
      myListings: "My listings",
      likedListings: "Liked listings",
      settings: "Settings",
      logout: "Logout",
      adminDashboard: "Admin dashboard",
      language: "Language"
    },

    // Hero Section
    hero: {
      title: "Zanzibar travel guide & business directory",
      subtitle: "Your complete travel guide to Zanzibar. Find verified local services, discover things to do, read reviews, and explore activities in Stone Town, Paje, Nungwi, and beyond",
      searchPlaceholder: "Restaurant, taxi, fundi…",
      allLocations: "All locations",
      searchButton: "Search",
      stat1: "1000+ Businesses",
      stat2: "5000+ Reviews",
      stat3: "Verified listings"
    },

    // Categories
    categories: {
      title: "Zanzibar business directory by category",
      subtitle: "Find local services and things to do across Zanzibar",
      jobs: "Jobs",
      jobsDesc: "Find employment opportunities",
      events: "Events",
      eventsDesc: "Discover happenings",
      business: "Business",
      businessDesc: "Restaurants, clubs, taxis",
      automotive: "Automotive",
      automotiveDesc: "Cars & repairs",
      activities: "Activities",
      activitiesDesc: "Things to do: surfing, diving, tours, activities",
      usefulInfo: "Useful info",
      usefulInfoDesc: "Tips & services",
      accommodation: "Accommodation",
      accommodationDesc: "Hotels and stays",
      viewAll: "View all",
      viewAllDesc: "Browse everything"
    },

    // Locations
    locations: {
      stoneTown: "Stone Town",
      nungwi: "Nungwi",
      paje: "Paje",
      jambiani: "Jambiani",
      kendwa: "Kendwa",
      zanzibar: "Zanzibar",
      allLocations: "All locations"
    },

    // Listings
    listings: {
      featuredListings: "Featured listings",
      boostedListings: "Boosted listings",
      allListings: "All listings",
      topBusinesses: "Top businesses",
      newListings: "New listings",
      viewDetails: "View details",
      contactBusiness: "Contact business",
      getDirections: "Get directions",
      callNow: "Call now",
      visitWebsite: "Visit website",
      shareButton: "Share",
      saveButton: "Save",
      likeButton: "Like",
      boosted: "Boosted",
      new: "New",
      verified: "Verified",
      featured: "Featured",
      loading: "Loading...",
      noResults: "No results found",
      showing: "Showing",
      of: "of",
      results: "results",
      page: "Page",
      previous: "Previous",
      next: "Next",
      filters: "Filters",
      sortBy: "Sort by",
      gridView: "Grid view",
      listView: "List view"
    },

    // Business Dashboard
    business: {
      dashboard: "Business dashboard",
      welcome: "Welcome back",
      overview: "Overview",
      myListings: "My listings",
      addListing: "Add new listing",
      editListing: "Edit listing",
      deleteListing: "Delete listing",
      boostListing: "Boost listing",
      activeListings: "Active listings",
      draftListings: "Draft listings",
      expiredListings: "Expired listings",
      tokenBalance: "Token balance",
      purchaseTokens: "Purchase tokens",
      buyTokens: "Buy tokens",
      analytics: "Analytics",
      views: "Views",
      clicks: "Clicks",
      calls: "Calls",
      messages: "Messages",
      performance: "Performance",
      listings: "Listings",
      status: "Status",
      actions: "Actions",
      edit: "Edit",
      boost: "Boost",
      delete: "Delete",
      active: "Active",
      inactive: "Inactive",
      pending: "Pending",
      expired: "Expired"
    },

    // Listing Form
    listingForm: {
      title: "Listing title",
      titlePlaceholder: "Enter business name",
      description: "Description",
      descriptionPlaceholder: "Describe your business...",
      category: "Category",
      selectCategory: "Select a category",
      location: "Location",
      selectLocation: "Select location",
      address: "Address",
      addressPlaceholder: "Street address",
      phone: "Phone number",
      phonePlaceholder: "+255 XXX XXX XXX",
      email: "Email",
      emailPlaceholder: "business@example.com",
      website: "Website",
      websitePlaceholder: "https://example.com",
      what3words: "What3Words location",
      what3wordsPlaceholder: "///word.word.word",
      images: "Images",
      uploadImages: "Upload images",
      features: "Features",
      parking: "Parking",
      wifi: "Wi-Fi",
      delivery: "Delivery",
      familyFriendly: "Family friendly",
      petFriendly: "Pet friendly",
      wheelchair: "Wheelchair accessible",
      outdoorSeating: "Outdoor seating",
      creditCards: "Accepts credit cards",
      hours: "Opening hours",
      monday: "Monday",
      tuesday: "Tuesday",
      wednesday: "Wednesday",
      thursday: "Thursday",
      friday: "Friday",
      saturday: "Saturday",
      sunday: "Sunday",
      closed: "Closed",
      open24: "Open 24 hours",
      saveListing: "Save listing",
      cancel: "Cancel",
      publishing: "Publishing...",
      published: "Published",
      error: "Error publishing listing"
    },

    // User Profile
    profile: {
      title: "My profile",
      accountType: "Account type",
      regularUser: "Regular user",
      businessOwner: "Business owner",
      administrator: "Administrator",
      fullName: "Full name",
      email: "Email",
      phone: "Phone number",
      location: "Location",
      bio: "Bio",
      profilePicture: "Profile picture",
      changePicture: "Change picture",
      uploadPicture: "Upload new picture",
      editProfile: "Edit profile",
      saveChanges: "Save changes",
      savingChanges: "Saving...",
      changesSaved: "Changes saved",
      likedListings: "Liked listings",
      myListings: "My listings",
      recentActivity: "Recent activity",
      stats: "Statistics",
      joined: "Joined",
      lastActive: "Last active"
    },

    // Settings
    settings: {
      title: "Settings",
      accountSettings: "Account settings",
      profileInfo: "Profile information",
      securitySettings: "Security",
      notificationSettings: "Notifications",
      privacySettings: "Privacy",
      languageSettings: "Language",
      changePassword: "Change password",
      currentPassword: "Current password",
      newPassword: "New password",
      confirmPassword: "Confirm password",
      updatePassword: "Update password",
      emailNotifications: "Email notifications",
      pushNotifications: "Push notifications",
      marketingEmails: "Marketing emails",
      weeklyDigest: "Weekly digest",
      newMessages: "New messages",
      listingUpdates: "Listing updates",
      deleteAccount: "Delete account",
      deleteAccountWarning: "This action cannot be undone",
      preferredLanguage: "Preferred language",
      saveSettings: "Save settings",
      settingsSaved: "Settings saved"
    },

    // Authentication
    auth: {
      signIn: "Sign in",
      signUp: "Sign up",
      signOut: "Sign out",
      email: "Email address",
      emailPlaceholder: "you@example.com",
      password: "Password",
      passwordPlaceholder: "Enter password",
      confirmPassword: "Confirm password",
      fullName: "Full name",
      fullNamePlaceholder: "John doe",
      accountType: "Account type",
      regularUser: "Regular user",
      businessOwner: "Business owner",
      rememberMe: "Remember me",
      forgotPassword: "Forgot password?",
      resetPassword: "Reset password",
      backToLogin: "Back to login",
      createAccount: "Create account",
      haveAccount: "Already have an account?",
      dontHaveAccount: "Don't have an account?",
      signInLink: "Sign in",
      signUpLink: "Sign up",
      signingIn: "Signing in...",
      signingUp: "Creating account...",
      welcomeBack: "Welcome back to ZanziBiz",
      welcomeBackDesc: "Connect with local businesses and discover opportunities across Zanzibar",
      createAccountTitle: "Join ZanziBiz",
      createAccountDesc: "Start discovering and connecting with businesses in Zanzibar",
      orContinueWith: "Or continue with",
      termsAgree: "I agree to the",
      termsOfService: "Terms of service",
      and: "and",
      privacyPolicy: "Privacy policy"
    },

    // Admin Dashboard
    admin: {
      dashboard: "Admin dashboard",
      overview: "Overview",
      users: "Users",
      businesses: "Businesses",
      listings: "Listings",
      reports: "Reports",
      analytics: "Analytics",
      settings: "Settings",
      totalUsers: "Total users",
      totalBusinesses: "Total businesses",
      totalListings: "Total listings",
      activeListings: "Active listings",
      pendingApproval: "Pending approval",
      flaggedContent: "Flagged content",
      recentActivity: "Recent activity",
      userManagement: "User management",
      contentModeration: "Content moderation",
      systemSettings: "System settings",
      viewAll: "View all",
      approve: "Approve",
      reject: "Reject",
      ban: "Ban",
      unban: "Unban",
      delete: "Delete",
      edit: "Edit"
    },

    // Common UI Elements
    common: {
      loading: "Loading...",
      error: "Error",
      success: "Success",
      warning: "Warning",
      info: "Information",
      close: "Close",
      save: "Save",
      cancel: "Cancel",
      confirm: "Confirm",
      delete: "Delete",
      edit: "Edit",
      update: "Update",
      create: "Create",
      add: "Add",
      remove: "Remove",
      back: "Back",
      next: "Next",
      previous: "Previous",
      submit: "Submit",
      search: "Search",
      filter: "Filter",
      sort: "Sort",
      clear: "Clear",
      clearAll: "Clear all",
      apply: "Apply",
      reset: "Reset",
      view: "View",
      download: "Download",
      upload: "Upload",
      share: "Share",
      copy: "Copy",
      copied: "Copied",
      more: "More",
      less: "Less",
      showMore: "Show more",
      showLess: "Show less",
      readMore: "Read more",
      readLess: "Read less",
      seeAll: "See all",
      collapse: "Collapse",
      expand: "Expand",
      yes: "Yes",
      no: "No",
      ok: "OK",
      done: "Done",
      skip: "Skip",
      required: "Required",
      optional: "Optional",
      select: "Select",
      selected: "Selected",
      all: "All",
      none: "None",
      other: "Other",
      language: "Language"
    },

    // Footer
    footer: {
      forUsers: "For users",
      forBusinesses: "For businesses",
      company: "Company",
      browseListings: "Browse listings",
      featuredBusinesses: "Featured businesses",
      createAccount: "Create account",
      listBusiness: "List your business",
      businessLogin: "Business login",
      pricing: "Pricing",
      aboutUs: "About us",
      contact: "Contact",
      helpCenter: "Help centre",
      termsOfService: "Terms of service",
      privacyPolicy: "Privacy policy",
      copyright: "© 2026 ZanziBiz. All rights reserved. Made in Zanzibar"
    },

    // About Section
    about: {
      title: "Why choose ZanziBiz?",
      subtitle: "The best way to discover local businesses in Zanzibar",
      feature1Title: "Verified businesses",
      feature1Desc: "All listings are verified to ensure quality and authenticity",
      feature2Title: "Real reviews",
      feature2Desc: "Read genuine reviews from real customers to make informed decisions",
      feature3Title: "Quick & easy",
      feature3Desc: "Find what you need instantly with our powerful search and filters"
    },

    // CTA Section
    cta: {
      title: "Ready to grow your business?",
      description: "Join hundreds of businesses already on ZanziBiz and reach thousands of potential customers",
      button: "List your business free"
    }
  },

  sw: {
    // Navigation
    nav: {
      home: "Nyumbani",
      categories: "Vikundi",
      listings: "Saraka ya Biashara",
      directory: "Saraka",
      about: "Kuhusu",
      usefulInfo: "Mwongozo wa Usafiri",
      signIn: "Ingia",
      signUp: "Jisajili",
      listYourBusiness: "Orodhesha Biashara Yako",
      dashboard: "Dashibodi",
      myProfile: "Wasifu Wangu",
      myListings: "Orodha Zangu",
      likedListings: "Orodha Nilizopenda",
      settings: "Mipangilio",
      logout: "Toka",
      adminDashboard: "Dashibodi ya Msimamizi",
      language: "Lugha"
    },

    // Hero Section
    hero: {
      title: "Mwongozo wa Usafiri wa Zanzibar na Saraka ya Biashara",
      subtitle: "Mwongozo wako kamili wa kusafiri Zanzibar. Tafuta huduma za mitaa zilizothibitishwa, gundua mambo ya kufanya, soma maoni, na chunguza shughuli katika Mji Mkongwe, Paje, Nungwi, na zaidi",
      searchPlaceholder: "Mgahawa, teksi, fundi…",
      allLocations: "Maeneo Yote",
      searchButton: "Tafuta",
      stat1: "Biashara 1000+",
      stat2: "Maoni 5000+",
      stat3: "Orodha Zilizothibitishwa"
    },

    // Categories
    categories: {
      title: "Saraka ya Biashara ya Zanzibar kwa Kikundi",
      subtitle: "Pata huduma za mitaa na mambo ya kufanya katika Zanzibar",
      jobs: "Kazi",
      jobsDesc: "Tafuta ajira",
      events: "Matukio",
      eventsDesc: "Gundua matukio",
      business: "Biashara",
      businessDesc: "Migahawa, vilabu, teksi",
      automotive: "Magari",
      automotiveDesc: "Magari na ukarabati",
      activities: "Shughuli",
      activitiesDesc: "Mambo ya kufanya: kutiririka, kuzamia, ziara, shughuli",
      usefulInfo: "Taarifa Muhimu",
      usefulInfoDesc: "Vidokezo na huduma",
      accommodation: "Malazi",
      accommodationDesc: "Hoteli na makazi",
      viewAll: "Angalia Yote",
      viewAllDesc: "Vinjari kila kitu"
    },

    // Locations
    locations: {
      stoneTown: "Mji Mkongwe",
      nungwi: "Nungwi",
      paje: "Paje",
      jambiani: "Jambiani",
      kendwa: "Kendwa",
      zanzibar: "Zanzibar",
      allLocations: "Maeneo Yote"
    },

    // Listings
    listings: {
      featuredListings: "Orodha Maalum",
      boostedListings: "Orodha Zilizoimarishwa",
      allListings: "Orodha Zote",
      topBusinesses: "Biashara Bora",
      newListings: "Orodha Mpya",
      viewDetails: "Angalia Maelezo",
      contactBusiness: "Wasiliana na Biashara",
      getDirections: "Pata Maelekezo",
      callNow: "Piga Simu Sasa",
      visitWebsite: "Tembelea Tovuti",
      shareButton: "Shiriki",
      saveButton: "Hifadhi",
      likeButton: "Penda",
      boosted: "Imeimarishwa",
      new: "Mpya",
      verified: "Imethibitishwa",
      featured: "Maalum",
      loading: "Inapakia...",
      noResults: "Hakuna matokeo",
      showing: "Inaonyesha",
      of: "ya",
      results: "matokeo",
      page: "Ukurasa",
      previous: "Iliyotangulia",
      next: "Inayofuata",
      filters: "Vichujio",
      sortBy: "Panga kwa",
      gridView: "Muonekano wa Gridi",
      listView: "Muonekano wa Orodha"
    },

    // Business Dashboard
    business: {
      dashboard: "Dashibodi ya Biashara",
      welcome: "Karibu tena",
      overview: "Muhtasari",
      myListings: "Orodha Zangu",
      addListing: "Ongeza Orodha Mpya",
      editListing: "Hariri Orodha",
      deleteListing: "Futa Orodha",
      boostListing: "Imarisha Orodha",
      activeListings: "Orodha Hai",
      draftListings: "Orodha za Rasimu",
      expiredListings: "Orodha Zilizomalizika",
      tokenBalance: "Salio la Tokeni",
      purchaseTokens: "Nunua Tokeni",
      buyTokens: "Nunua Tokeni",
      analytics: "Takwimu",
      views: "Maoni",
      clicks: "Mibofyo",
      calls: "Simu",
      messages: "Ujumbe",
      performance: "Utendaji",
      listings: "Orodha",
      status: "Hali",
      actions: "Vitendo",
      edit: "Hariri",
      boost: "Imarisha",
      delete: "Futa",
      active: "Hai",
      inactive: "Haifanyi Kazi",
      pending: "Inasubiri",
      expired: "Imemalizika"
    },

    // Listing Form
    listingForm: {
      title: "Kichwa cha Orodha",
      titlePlaceholder: "Ingiza jina la biashara",
      description: "Maelezo",
      descriptionPlaceholder: "Eleza biashara yako...",
      category: "Kikundi",
      selectCategory: "Chagua kikundi",
      location: "Mahali",
      selectLocation: "Chagua mahali",
      address: "Anwani",
      addressPlaceholder: "Anwani ya mtaa",
      phone: "Nambari ya Simu",
      phonePlaceholder: "+255 XXX XXX XXX",
      email: "Barua Pepe",
      emailPlaceholder: "biashara@example.com",
      website: "Tovuti",
      websitePlaceholder: "https://example.com",
      what3words: "Mahali pa What3Words",
      what3wordsPlaceholder: "///neno.neno.neno",
      images: "Picha",
      uploadImages: "Pakia Picha",
      features: "Vipengele",
      parking: "Maegesho",
      wifi: "Wi-Fi",
      delivery: "Uwasilishaji",
      familyFriendly: "Rafiki kwa Familia",
      petFriendly: "Rafiki kwa Wanyama",
      wheelchair: "Inaweza Kufikiwa na Kiti cha Magurudumu",
      outdoorSeating: "Viti vya Nje",
      creditCards: "Inakubali Kadi za Mkopo",
      hours: "Masaa ya Kufungua",
      monday: "Jumatatu",
      tuesday: "Jumanne",
      wednesday: "Jumatano",
      thursday: "Alhamisi",
      friday: "Ijumaa",
      saturday: "Jumamosi",
      sunday: "Jumapili",
      closed: "Imefungwa",
      open24: "Wazi Masaa 24",
      saveListing: "Hifadhi Orodha",
      cancel: "Ghairi",
      publishing: "Inachapisha...",
      published: "Imechapishwa",
      error: "Hitilafu ya kuchapisha orodha"
    },

    // User Profile
    profile: {
      title: "Wasifu Wangu",
      accountType: "Aina ya Akaunti",
      regularUser: "Mtumiaji wa Kawaida",
      businessOwner: "Mmiliki wa Biashara",
      administrator: "Msimamizi",
      fullName: "Jina Kamili",
      email: "Barua Pepe",
      phone: "Nambari ya Simu",
      location: "Mahali",
      bio: "Wasifu",
      profilePicture: "Picha ya Wasifu",
      changePicture: "Badilisha Picha",
      uploadPicture: "Pakia Picha Mpya",
      editProfile: "Hariri Wasifu",
      saveChanges: "Hifadhi Mabadiliko",
      savingChanges: "Inahifadhi...",
      changesSaved: "Mabadiliko yamehifadhiwa",
      likedListings: "Orodha Nilizopenda",
      myListings: "Orodha Zangu",
      recentActivity: "Shughuli za Hivi Karibuni",
      stats: "Takwimu",
      joined: "Alijiunga",
      lastActive: "Hai Mwisho"
    },

    // Settings
    settings: {
      title: "Mipangilio",
      accountSettings: "Mipangilio ya Akaunti",
      profileInfo: "Taarifa za Wasifu",
      securitySettings: "Usalama",
      notificationSettings: "Arifa",
      privacySettings: "Faragha",
      languageSettings: "Lugha",
      changePassword: "Badilisha Nenosiri",
      currentPassword: "Nenosiri la Sasa",
      newPassword: "Nenosiri Jipya",
      confirmPassword: "Thibitisha Nenosiri",
      updatePassword: "Sasisha Nenosiri",
      emailNotifications: "Arifa za Barua Pepe",
      pushNotifications: "Arifa za Kusukuma",
      marketingEmails: "Barua Pepe za Masoko",
      weeklyDigest: "Muhtasari wa Kila Wiki",
      newMessages: "Ujumbe Mpya",
      listingUpdates: "Masasisho ya Orodha",
      deleteAccount: "Futa Akaunti",
      deleteAccountWarning: "Kitendo hiki hakiwezi kutenduliwa",
      preferredLanguage: "Lugha Inayopendelewa",
      saveSettings: "Hifadhi Mipangilio",
      settingsSaved: "Mipangilio imehifadhiwa"
    },

    // Authentication
    auth: {
      signIn: "Ingia",
      signUp: "Jisajili",
      signOut: "Toka",
      email: "Anwani ya Barua Pepe",
      emailPlaceholder: "wewe@example.com",
      password: "Nenosiri",
      passwordPlaceholder: "Ingiza nenosiri",
      confirmPassword: "Thibitisha Nenosiri",
      fullName: "Jina Kamili",
      fullNamePlaceholder: "Juma Abdallah",
      accountType: "Aina ya Akaunti",
      regularUser: "Mtumiaji wa Kawaida",
      businessOwner: "Mmiliki wa Biashara",
      rememberMe: "Nikumbuke",
      forgotPassword: "Umesahau nenosiri?",
      resetPassword: "Weka Upya Nenosiri",
      backToLogin: "Rudi kwa Kuingia",
      createAccount: "Fungua Akaunti",
      haveAccount: "Tayari una akaunti?",
      dontHaveAccount: "Huna akaunti?",
      signInLink: "Ingia",
      signUpLink: "Jisajili",
      signingIn: "Inaingia...",
      signingUp: "Inafungua akaunti...",
      welcomeBack: "Karibu Tena ZanziBiz",
      welcomeBackDesc: "Unganisha na biashara za mitaa na gundua fursa katika Zanzibar",
      createAccountTitle: "Jiunge na ZanziBiz",
      createAccountDesc: "Anza kugundua na kuunganisha na biashara za Zanzibar",
      orContinueWith: "Au endelea na",
      termsAgree: "Nakubali",
      termsOfService: "Masharti ya Huduma",
      and: "na",
      privacyPolicy: "Sera ya Faragha"
    },

    // Admin Dashboard
    admin: {
      dashboard: "Dashibodi ya Msimamizi",
      overview: "Muhtasari",
      users: "Watumiaji",
      businesses: "Biashara",
      listings: "Orodha",
      reports: "Ripoti",
      analytics: "Takwimu",
      settings: "Mipangilio",
      totalUsers: "Jumla ya Watumiaji",
      totalBusinesses: "Jumla ya Biashara",
      totalListings: "Jumla ya Orodha",
      activeListings: "Orodha Hai",
      pendingApproval: "Inasubiri Idhini",
      flaggedContent: "Maudhui Yaliyolipishwa",
      recentActivity: "Shughuli za Hivi Karibuni",
      userManagement: "Usimamizi wa Watumiaji",
      contentModeration: "Usimamizi wa Maudhui",
      systemSettings: "Mipangilio ya Mfumo",
      viewAll: "Angalia Yote",
      approve: "Idhinisha",
      reject: "Kataa",
      ban: "Zuia",
      unban: "Ondoa Kizuizi",
      delete: "Futa",
      edit: "Hariri"
    },

    // Common UI Elements
    common: {
      loading: "Inapakia...",
      error: "Hitilafu",
      success: "Mafanikio",
      warning: "Onyo",
      info: "Taarifa",
      close: "Funga",
      save: "Hifadhi",
      cancel: "Ghairi",
      confirm: "Thibitisha",
      delete: "Futa",
      edit: "Hariri",
      update: "Sasisha",
      create: "Unda",
      add: "Ongeza",
      remove: "Ondoa",
      back: "Rudi",
      next: "Inayofuata",
      previous: "Iliyotangulia",
      submit: "Wasilisha",
      search: "Tafuta",
      filter: "Chuja",
      sort: "Panga",
      clear: "Futa",
      clearAll: "Futa Yote",
      apply: "Tekeleza",
      reset: "Weka Upya",
      view: "Angalia",
      download: "Pakua",
      upload: "Pakia",
      share: "Shiriki",
      copy: "Nakili",
      copied: "Imenakiliwa",
      more: "Zaidi",
      less: "Kidogo",
      showMore: "Onyesha Zaidi",
      showLess: "Onyesha Kidogo",
      readMore: "Soma Zaidi",
      readLess: "Soma Kidogo",
      seeAll: "Angalia Yote",
      collapse: "Kunja",
      expand: "Panua",
      yes: "Ndiyo",
      no: "Hapana",
      ok: "Sawa",
      done: "Imekamilika",
      skip: "Ruka",
      required: "Inahitajika",
      optional: "Si Lazima",
      select: "Chagua",
      selected: "Umechagua",
      all: "Yote",
      none: "Hakuna",
      other: "Nyingine",
      language: "Lugha"
    },

    // Footer
    footer: {
      forUsers: "Kwa Watumiaji",
      forBusinesses: "Kwa Biashara",
      company: "Kampuni",
      browseListings: "Vinjari Orodha",
      featuredBusinesses: "Biashara Maalum",
      createAccount: "Fungua Akaunti",
      listBusiness: "Orodhesha Biashara Yako",
      businessLogin: "Ingia kwa Biashara",
      pricing: "Bei",
      aboutUs: "Kuhusu Sisi",
      contact: "Wasiliana",
      helpCenter: "Kituo cha Msaada",
      termsOfService: "Masharti ya Huduma",
      privacyPolicy: "Sera ya Faragha",
      copyright: "© 2026 ZanziBiz. Haki zote zimehifadhiwa. Imetengenezwa Zanzibar"
    },

    // About Section
    about: {
      title: "Kwa Nini Uchague ZanziBiz?",
      subtitle: "Njia bora ya kugundua biashara za mitaa Zanzibar",
      feature1Title: "Biashara Zilizothibitishwa",
      feature1Desc: "Orodha zote zimethibitishwa kuhakikisha ubora na uhalisi",
      feature2Title: "Maoni ya Kweli",
      feature2Desc: "Soma maoni ya kweli kutoka kwa wateja wa kweli ili kufanya maamuzi sahihi",
      feature3Title: "Haraka na Rahisi",
      feature3Desc: "Pata unachohitaji mara moja na utafutaji wetu wenye nguvu na vichujio"
    },

    // CTA Section
    cta: {
      title: "Uko Tayari Kukuza Biashara Yako?",
      description: "Jiunge na mamia ya biashara tayari kwenye ZanziBiz na fikia maelfu ya wateja watarajiwa",
      button: "Orodhesha Biashara Yako Bure"
    }
  }
};

let currentLanguage = localStorage.getItem('zanzibiz_language') || 'en';

export function getCurrentLanguage() {
  return currentLanguage;
}

export function setLanguage(lang) {
  if (translations[lang]) {
    currentLanguage = lang;
    localStorage.setItem('zanzibiz_language', lang);
    document.documentElement.lang = lang;
    return true;
  }
  return false;
}

export function t(key) {
  const keys = key.split('.');
  let value = translations[currentLanguage];

  for (const k of keys) {
    if (value && typeof value === 'object') {
      value = value[k];
    } else {
      return key;
    }
  }

  return value || key;
}

export function initLanguage() {
  const savedLang = localStorage.getItem('zanzibiz_language');
  if (savedLang && translations[savedLang]) {
    currentLanguage = savedLang;
    document.documentElement.lang = savedLang;
  }
}

export { translations };
