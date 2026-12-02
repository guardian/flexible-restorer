@content-search 
Feature: Find content version history from the splash screen
  This allows an editor to check who made changes
  Or to restore a specific snapshot of Composer content

  Background:
    Given the application stack is running
    And I am signed in through pan-domain auth

  Scenario: An editor can find version history from a valid Composer URL
    Given I am an editor recovering and reviewing content
    And I am using the splash screen search page
    When I submit a valid Content API URL in the search form
    Then I should see the content version history for that Content API URL
  # Evidence: public/src/app/templates/splash-screen.html#L9-L26 (search form & input)
  # Evidence: public/src/app/controllers/SearchFormCtrl.js#L9-L13 (formSubmit navigates to versions)
  
  Scenario: An editor can find version history by entering only a content id
    Given I am an editor recovering and reviewing content
    And I am using the splash screen search page
    When I submit a content id value in the search form
    Then I should be taken to the version history route for that content id
  # Evidence: public/src/app/controllers/SearchFormCtrl.js#L9-L13 (builds /content/:id/versions)

  Scenario: Search cannot be submitted while the query is empty
    Given I am an editor recovering and reviewing content
    And I am using the splash screen search page
    When the query input is empty
    Then the Search button should be disabled
    And the form should require a query value
  # Evidence: public/src/app/templates/splash-screen.html#L16-L26 (ng-required input & ng-disabled Search button)

  Scenario: A trailing slash in the submitted URL shows an error
    Given I am an editor recovering and reviewing content
    And I am using the splash screen search page
    When I submit a URL that ends with a trailing slash
    Then I should stay on the splash screen with an error on the Composer URL input
  # Evidence: public/src/app/components/SearchForm.tsx (final path segment via split('/'); fetch before navigating)

  Scenario: An editor sees an error when no snapshots exist for the searched content
    Given I am an editor recovering and reviewing content
    And I am using the splash screen search page
    When I submit a content id that has no snapshots
    And I should see an error message that no snapshots are available for that piece of content
  # Evidence: public/src/app/controllers/SearchFormCtrl.js#L9-L13 (navigates to versions route)
  # Evidence: public/src/app/collections/SnapshotIdModels.js#L42-L45 (rejects when no snapshots)
  # Evidence: public/src/app/controllers/SnapshotListCtrl.js#L34-L38 (publishes error on failure)
  # Evidence: public/src/app/components/error-modal/ErrorModal.tsx (subscribes and renders)
  # Evidence: public/src/app/templates/restore-list.html (React error modal host)

