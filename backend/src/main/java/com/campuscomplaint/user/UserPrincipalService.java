package com.campuscomplaint.user;

import java.util.Optional;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

@Service
public class UserPrincipalService implements UserDetailsService {
  private final UserRepository users;

  public UserPrincipalService(UserRepository users) {
    this.users = users;
  }

  @Override
  public UserDetails loadUserByUsername(String username) throws UsernameNotFoundException {
    User user = users.findByEmailIgnoreCase(username)
        .orElseThrow(() -> new UsernameNotFoundException("User not found"));
    return UserPrincipal.fromUser(user);
  }

  public Optional<UserPrincipal> loadUserById(long id) {
    return users.findById(id).map(UserPrincipal::fromUser);
  }
}

